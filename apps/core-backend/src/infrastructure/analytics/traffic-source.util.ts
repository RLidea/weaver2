export type TrafficSource = 'direct' | 'search' | 'social' | 'referral';

const SEARCH_DOMAINS = [
  'naver.com',
  'daum.net',
  'bing.com',
  'duckduckgo.com',
  'baidu.com',
];

// google · yahoo 는 나라마다 도메인이 다르다 (google.co.kr · google.com.hk · google.de)
const COUNTRY_SEARCH_HOST =
  /(^|\.)(google|yahoo)\.(com|[a-z]{2}|(co|com)\.[a-z]{2})$/;

const SOCIAL_DOMAINS = [
  'facebook.com',
  'twitter.com',
  'x.com',
  't.co', // X 의 링크 단축 주소
  'instagram.com',
  'linkedin.com',
  'youtube.com',
  'tiktok.com',
  'kakao.com',
  'blog.naver.com',
];

/**
 * 유입 주소를 도메인으로 분류한다. 주소 전체에서 글자를 찾으면 `mybing.com` 이나
 * `?from=google.com` 도 걸리므로 호스트가 그 도메인이거나 하위 도메인일 때만 맞는 것으로 본다.
 */
export function classifyReferrer(
  referrer: string | null | undefined,
): TrafficSource {
  if (!referrer) return 'direct';

  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'referral';
  }

  // blog.naver.com 은 naver.com 의 하위 도메인이라 소셜을 먼저 본다
  if (matchesDomain(host, SOCIAL_DOMAINS)) return 'social';
  if (COUNTRY_SEARCH_HOST.test(host) || matchesDomain(host, SEARCH_DOMAINS)) {
    return 'search';
  }
  return 'referral';
}

export function countTrafficSources(
  views: Array<{ referrer: string | null }>,
): Record<TrafficSource, number> {
  const sources = { direct: 0, search: 0, social: 0, referral: 0 };
  views.forEach((view) => {
    sources[classifyReferrer(view.referrer)]++;
  });
  return sources;
}

function matchesDomain(host: string, domains: string[]): boolean {
  return domains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}
