import { classifyReferrer, countTrafficSources } from './traffic-source.util';

describe('classifyReferrer', () => {
  it.each([null, undefined, ''])(
    '유입 주소가 없으면 direct (%p)',
    (referrer) => {
      expect(classifyReferrer(referrer)).toBe('direct');
    },
  );

  it.each([
    'https://google.com/search?q=a',
    'https://www.google.com/',
    'https://www.google.co.kr/',
    'https://m.search.naver.com/search.naver?query=a',
    'https://search.daum.net/search?q=a',
    'https://www.google.com.hk/',
    'https://www.google.de/',
    'https://search.yahoo.com/',
    'https://search.yahoo.co.jp/',
    'https://duckduckgo.com/',
    'https://www.baidu.com/',
    'https://www.bing.com/',
    'HTTPS://WWW.GOOGLE.COM/',
  ])('검색 엔진은 search (%s)', (referrer) => {
    expect(classifyReferrer(referrer)).toBe('search');
  });

  it.each([
    'https://l.facebook.com/l.php',
    'https://x.com/someone/status/1',
    'https://t.co/abc',
    'https://twitter.com/someone',
    'https://www.instagram.com/',
    'https://www.linkedin.com/',
    'https://www.youtube.com/',
    'https://www.tiktok.com/',
    'https://story.kakao.com/',
    'https://blog.naver.com/someone/1',
    'https://m.blog.naver.com/someone/1',
  ])('소셜은 social (%s)', (referrer) => {
    expect(classifyReferrer(referrer)).toBe('social');
  });

  it.each([
    'https://mybing.com/',
    'https://notx.com/',
    'https://notgoogle.com/',
    'https://google.example.org/',
    'https://google.com.example.org/',
    'https://google.com@example.org/',
    'https://example.org/google.com',
    'https://example.org/?from=facebook.com',
    'google.com',
    'not a url',
  ])('도메인이 목록과 다르거나 읽을 수 없으면 referral (%s)', (referrer) => {
    expect(classifyReferrer(referrer)).toBe('referral');
  });
});

describe('countTrafficSources', () => {
  it('종류별로 센다', () => {
    expect(
      countTrafficSources([
        { referrer: null },
        { referrer: 'https://www.google.com/' },
        { referrer: 'https://search.daum.net/' },
        { referrer: 'https://blog.naver.com/a' },
        { referrer: 'https://example.org/' },
      ]),
    ).toEqual({ direct: 1, search: 2, social: 1, referral: 1 });
  });

  it('기록이 없으면 모두 0', () => {
    expect(countTrafficSources([])).toEqual({
      direct: 0,
      search: 0,
      social: 0,
      referral: 0,
    });
  });
});
