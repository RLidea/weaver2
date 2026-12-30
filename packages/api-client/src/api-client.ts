import { ApiError, ApiErrorResponse, ApiResponse } from './types/api';

type RequestOptions = Omit<RequestInit, 'body' | 'method'> & {
  /** true이면 401 후 refresh 실패 시 onAuthError를 호출하지 않는다. */
  skipOnAuthError?: boolean;
};

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * 성공하면 refresh_token 쿠키가 바뀌는 요청 (`메서드 경로`).
 *
 * 서버는 CSRF 토큰을 refresh_token 에 묶는다(security.middleware.ts 의 getSessionIdentifier).
 * 그래서 이 경로가 성공한 뒤에는 받아 둔 CSRF 토큰이 무효다 — 캐시를 버린다.
 * OAuth 복귀는 백엔드 리다이렉트로 페이지를 새로 받으므로 캐시가 저절로 비어 여기 없다.
 */
const SESSION_ROTATING_REQUESTS = new Set([
  'POST /v1/auth/sign-in',
  'POST /v1/auth/2fa/authenticate',
  'POST /v1/auth/refresh',
  'POST /v1/auth/sign-out',
  'DELETE /v1/users/me', // 탈퇴 — 쿠키를 지운다
]);

/**
 * 겹친 갱신에서 졌을 때 다시 묻기 전의 틈 — 먼저 간 갱신의 답이 쿠키에 닿을 시간이다.
 * 서버가 `reason: REFRESH_RACE` 로 알린 401 에만 쓴다. 로그인하지 않은 사람은 기다리지 않는다.
 */
const REFRESH_RACE_RETRY_MS = 1000;

/** 탭끼리 갱신을 줄 세우는 자물쇠 — 앞 탭이 멈춰 있어도 이만큼만 기다린다 */
const REFRESH_LOCK = 'auth-refresh';
const REFRESH_LOCK_WAIT_MS = 5000;

/**
 * 같은 출처의 탭들이 갱신을 하나씩 하게 한다. 뒤 탭은 앞 탭이 받은 새 쿠키로 갱신하니 겹치지 않는다.
 * 새로고침으로 화면이 사라지면 자물쇠도 풀린다 — 그때 겹치는 것은 REFRESH_RACE 재시도가 받는다.
 */
async function withRefreshLock<T>(run: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return run();
  let started = false;
  try {
    return await locks.request(
      REFRESH_LOCK,
      { signal: AbortSignal.timeout(REFRESH_LOCK_WAIT_MS) },
      () => {
        started = true;
        return run();
      },
    );
  } catch (error) {
    if (started) throw error;
    return run(); // 자물쇠를 못 얻었다 — 줄을 서지 않고 갱신한다
  }
}

export class ApiClient {
  private baseUrl: string;
  private isRefreshing = false;
  private refreshQueue: ((success: boolean) => void)[] = [];
  private onAuthError: (() => void) | null = null;
  private csrfToken: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * 인증 실패(refresh 불가) 시 호출할 콜백 등록.
   * AuthProvider에서 로그인 페이지로 redirect하는 함수를 주입한다.
   */
  setOnAuthError(callback: () => void) {
    this.onAuthError = callback;
  }

  /**
   * CSRF 토큰이 캐시되어 있으면 반환, 없으면 서버에서 발급받는다.
   * GET 요청이므로 CSRF 검사 대상이 아니다.
   */
  private async ensureCsrfToken(): Promise<string> {
    if (this.csrfToken) return this.csrfToken;

    const response = await fetch(`${this.baseUrl}/v1/auth/csrf-token`, {
      credentials: 'include',
    });

    if (!response.ok) {
      throw new ApiError(response.status, 'Failed to fetch CSRF token');
    }

    const data = (await response.json()) as ApiResponse<{ csrfToken: string }>;
    this.csrfToken = data.data.csrfToken;
    return this.csrfToken;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions,
    isRetry = false,
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${path}`;

    // skipOnAuthError는 fetch 옵션이 아니므로 분리
    const { skipOnAuthError, ...fetchOptions } = options ?? {};

    const csrfHeaders: Record<string, string> = {};
    if (MUTATION_METHODS.has(method)) {
      csrfHeaders['x-csrf-token'] = await this.ensureCsrfToken();
    }

    const isFormData = body instanceof FormData;
    const response = await fetch(url, {
      ...fetchOptions,
      method,
      credentials: 'include',
      headers: {
        // FormData는 브라우저가 Content-Type + boundary를 자동으로 설정
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...fetchOptions.headers,
        ...csrfHeaders,
      },
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (response.ok && SESSION_ROTATING_REQUESTS.has(`${method} ${path}`)) {
      this.csrfToken = null;
    }

    if (response.status === 204) {
      return { message: 'success', data: undefined as T };
    }

    if (!response.ok) {
      // CSRF 토큰 만료 → 캐시 무효화 후 1회 재시도
      if (response.status === 403 && !isRetry) {
        this.csrfToken = null;
        return this.request<T>(method, path, body, options, true);
      }

      // 액세스 토큰 만료 → refresh 후 1회 재시도
      // skipOnAuthError=true여도 세션이 살아있을 수 있으므로(리프레시 토큰 존재 가능성) 우선 리프레시를 시도한다.
      if (response.status === 401 && !isRetry) {
        // 본문을 **재시도 판단 전에** 읽어둔다. Response 본문은 한 번만 소비할 수 있어,
        // 재시도 분기를 지나고 나면 서버가 보낸 이유를 되찾을 방법이 없다.
        const unauthorizedBody = await this.readErrorBody(response);

        if (this.isRefreshing) {
          const refreshed = await new Promise<boolean>((resolve) => {
            this.refreshQueue.push(resolve);
          });

          if (refreshed) {
            return this.request<T>(method, path, body, options, true);
          }
          throw this.toApiError(response, unauthorizedBody, path);
        }

        const refreshed = await this.refresh();

        if (refreshed) {
          return this.request<T>(method, path, body, options, true);
        }

        // 리프레시 실패 시 skipOnAuthError가 false인 경우에만 로그인 페이지로 리다이렉트
        if (!skipOnAuthError) {
          this.onAuthError?.();
        }

        throw this.toApiError(response, unauthorizedBody, path);
      }

      throw this.toApiError(response, await this.readErrorBody(response), path);
    }

    return response.json().catch(() => {
      throw new ApiError(response.status, '응답을 처리할 수 없습니다.');
    }) as Promise<ApiResponse<T>>;
  }

  /** 에러 응답 본문. JSON 이 아니거나 이미 소비됐으면 null. */
  private async readErrorBody(
    response: Response,
  ): Promise<ApiErrorResponse | null> {
    return (await response.json().catch(() => null)) as ApiErrorResponse | null;
  }

  /**
   * 서버가 보낸 메시지를 그대로 살려 `ApiError` 를 만든다.
   *
   * 401 도 여기를 지난다. 예전에는 401 만 `'Unauthorized'` 라는 고정 문자열로 덮었는데,
   * **401 이 언제나 "세션 만료" 인 것은 아니다** — 비밀번호가 틀렸다거나 하는 이유를
   * 서버가 401 에 담아 보내도, 화면에는 영어 프레임워크 단어만 떴다.
   *
   * 세션 만료 쪽 처리는 그대로다 — 로그인 페이지로 보내는 것은 `onAuthError` 가 하고,
   * 이 함수는 무엇이 틀렸는지 말하는 일만 한다.
   */
  private toApiError(
    response: Response,
    errorBody: ApiErrorResponse | null,
    path: string,
  ): ApiError {
    const message = errorBody?.error?.message ?? 'Request failed';
    return new ApiError(
      response.status,
      Array.isArray(message) ? message.join(', ') : message,
      errorBody?.error?.path ?? path,
      errorBody?.error?.timestamp ?? new Date().toISOString(),
    );
  }

  private async refresh(): Promise<boolean> {
    if (this.isRefreshing) return false;
    this.isRefreshing = true;

    try {
      const success = await withRefreshLock(() => this.refreshSession());
      // 성공이면 refresh_token 이 바뀌었고, 실패면 서버가 쿠키를 지웠다 — 어느 쪽이든 CSRF 는 낡았다
      this.csrfToken = null;

      // 큐에 대기 중인 모든 요청에 결과 전달
      this.processQueue(success);
      return success;
    } catch {
      this.processQueue(false);
      return false;
    } finally {
      this.isRefreshing = false;
    }
  }

  private async refreshSession(): Promise<boolean> {
    let response = await this.postRefreshWithCsrfRetry();
    if (await this.lostRefreshRace(response)) {
      await new Promise((resolve) =>
        setTimeout(resolve, REFRESH_RACE_RETRY_MS),
      );
      this.csrfToken = null; // 기다리는 사이 쿠키가 바뀌었을 것이다
      response = await this.postRefreshWithCsrfRetry();
      // 또 졌을 때만 지운다 — 5xx · 429 로 실패한 것은 쿠키가 낡았다는 뜻이 아니다
      if (await this.lostRefreshRace(response)) await this.dropStaleSession();
    }
    return response.ok;
  }

  /**
   * 받아 둔 CSRF 가 낡았으면(다른 탭이 refresh 해 쿠키가 바뀌는 등) 새로 받아 1회 재시도한다.
   * 403 은 미들웨어에서 끊겨 refresh 핸들러에 닿지 않으므로, 여기서 포기하면 쿠키도 안 지워진다.
   */
  private async postRefreshWithCsrfRetry(): Promise<Response> {
    const response = await this.postRefresh();
    if (response.status !== 403) return response;
    this.csrfToken = null;
    return this.postRefresh();
  }

  /** 다른 탭이나 새로고침 전의 이 화면이 토큰을 먼저 바꿨는가 */
  private async lostRefreshRace(response: Response): Promise<boolean> {
    if (response.status !== 401) return false;
    return (await this.readErrorBody(response))?.error?.reason === 'REFRESH_RACE';
  }

  /**
   * 새 토큰이 끝내 안 왔다(답이 통신에서 사라짐). 쥔 낡은 쿠키를 지운다 —
   * 남겨 두면 30초 뒤 다시 나갔을 때 서버가 도난으로 보고 그 사람의 모든 기기를 로그아웃시킨다.
   */
  private async dropStaleSession(): Promise<void> {
    this.csrfToken = null;
    try {
      await fetch(`${this.baseUrl}/v1/auth/sign-out`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'x-csrf-token': await this.ensureCsrfToken() },
      });
    } catch {
      // 못 지워도 로그인 화면으로 보내는 일은 그대로 한다
    }
  }

  private async postRefresh(): Promise<Response> {
    return fetch(`${this.baseUrl}/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      // 도중에 새로고침해도 브라우저가 답을 끝까지 받아 새 쿠키를 둔다
      keepalive: true,
      headers: {
        'x-csrf-token': await this.ensureCsrfToken(),
      },
    });
  }

  private processQueue(success: boolean) {
    this.refreshQueue.forEach((resolve) => resolve(success));
    this.refreshQueue = [];
  }

  get<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('GET', path, undefined, options);
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('POST', path, body, options);
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', path, body, options);
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', path, body, options);
  }

  delete<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', path, undefined, options);
  }

  deleteWithBody<T>(path: string, body: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', path, body, options);
  }

  postForm<T>(path: string, body: FormData, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('POST', path, body, options);
  }
}

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error('NEXT_PUBLIC_API_URL environment variable is not set');
}

export const apiClient = new ApiClient(apiUrl);

/**
 * ApiClient 싱글톤 반환.
 * 비동기 초기화가 필요한 미래 확장을 위해 async 인터페이스로 유지한다.
 */
export async function waitForApiClient(): Promise<ApiClient> {
  return apiClient;
}
