import { getHeapStatistics } from 'node:v8';

const MB = 1024 * 1024;

/**
 * 힙 한도의 기본값은 V8 힙 상한의 이 비율이다.
 * 힙이 상한에 닿으면 프로세스가 메모리 부족으로 죽으므로, 그 전에 헬스가 먼저 알린다.
 */
export const DEFAULT_HEAP_LIMIT_RATIO = 0.8;

export interface HealthMemoryLimits {
  /** 힙 사용량 한도 (바이트) */
  heapBytes: number;
  /** RSS 한도 (바이트). 없으면 RSS 는 검사하지 않는다 */
  rssBytes?: number;
  /** 값이 적혀 있지만 양수로 읽히지 않아 무시한 환경변수 이름 */
  ignored: string[];
}

export interface HealthMemoryEnv {
  HEALTH_HEAP_LIMIT_MB?: unknown;
  HEALTH_RSS_LIMIT_MB?: unknown;
}

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === '';

/**
 * 헬스 검사가 쓸 메모리 한도를 정한다.
 *
 * - 힙: `HEALTH_HEAP_LIMIT_MB` 가 없으면 V8 힙 상한의 80%.
 * - RSS: `HEALTH_RSS_LIMIT_MB` 를 적었을 때만 검사한다. RSS 의 한계는 앱이 아니라
 *   서버와 프로세스 관리자(pm2 의 max_memory_restart, systemd 의 MemoryMax 등)가 정하므로,
 *   앱이 스스로 고를 수 있는 근거 있는 기본값이 없다. 그 한도보다 조금 낮게 적어 두면
 *   프로세스 관리자가 재시작하기 전에 헬스가 먼저 알린다.
 */
export function resolveHealthMemoryLimits(
  env: HealthMemoryEnv,
): HealthMemoryLimits {
  const ignored: string[] = [];

  const toBytes = (name: keyof HealthMemoryEnv): number | undefined => {
    const value = env[name];
    if (isBlank(value)) return undefined;

    const mb = Number(value);
    if (!Number.isFinite(mb) || mb <= 0) {
      ignored.push(name);
      return undefined;
    }
    return Math.floor(mb * MB);
  };

  const heapBytes =
    toBytes('HEALTH_HEAP_LIMIT_MB') ??
    Math.floor(getHeapStatistics().heap_size_limit * DEFAULT_HEAP_LIMIT_RATIO);
  const rssBytes = toBytes('HEALTH_RSS_LIMIT_MB');

  return { heapBytes, rssBytes, ignored };
}
