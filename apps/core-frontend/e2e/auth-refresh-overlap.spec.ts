import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';

/**
 * 갱신이 겹쳐도 로그아웃되지 않는다.
 *
 * 서버는 갱신 요청이 닿는 순간 refresh_token 을 새것으로 바꾼다. 그 답이 브라우저에 닿기 전에
 * 낡은 토큰으로 갱신이 한 번 더 나가면 401 이다. 두 자리에서 그렇게 된다.
 *   - 갱신 도중 새로고침 — 새 화면이 낡은 토큰을 들고 간다
 *   - 탭 여럿이 함께 갱신 — 늦은 탭이 낡은 토큰을 들고 간다 (Web Locks 로 하나씩 하게 해 막는다)
 *
 * 새로고침 시험은 순서를 고정한다: 서버가 답함 → 답을 붙잡아 둠 → 낡은 토큰의 갱신이 401 → 답을 놓음.
 * 답을 붙잡는 일은 작은 중계 서버가 한다. `route.fetch()` 로 늦추면 원래 요청의 `keepalive` 를 못 잰다.
 */

const ADMIN_EMAIL = 'admin@weaver.com';
const ADMIN_PASSWORD = 'secret!!';
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:4000';
const REFRESH = '**/v1/auth/refresh';

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('이메일').fill(ADMIN_EMAIL);
  await page.getByLabel('비밀번호').fill(ADMIN_PASSWORD);
  const shellReady = page.waitForResponse((res) =>
    res.url().endsWith('/v1/notifications/unread-count'),
  );
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await shellReady;
}

async function refreshCookie(context: BrowserContext) {
  return (await context.cookies()).find((c) => c.name === 'refresh_token')?.value;
}

/** 첫 갱신의 답을 붙잡아 둔다. 둘째 갱신이 401 을 받으면 놓는다 */
async function holdFirstRefresh(context: BrowserContext) {
  let answered!: () => void;
  const serverAnswered = new Promise<void>((resolve) => (answered = resolve));
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let target!: URL;
  const statuses: number[] = [];

  const relay = http.createServer((req, res) => {
    const upstream = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: target.host },
      },
      (answer) => {
        const chunks: Buffer[] = [];
        answer.on('data', (chunk: Buffer) => chunks.push(chunk));
        answer.on('end', () => {
          statuses.push(answer.statusCode ?? 0);
          answered();
          void held.then(() => {
            res.writeHead(answer.statusCode ?? 500, answer.headers);
            res.end(Buffer.concat(chunks));
          });
        });
      },
    );
    upstream.on('error', () => res.destroy());
    req.pipe(upstream);
  });
  await new Promise<void>((resolve) => relay.listen(0, resolve));
  const relayPort = String((relay.address() as AddressInfo).port);

  let refreshes = 0;
  await context.route(REFRESH, async (route) => {
    refreshes += 1;
    if (refreshes > 1) return route.continue();
    target = new URL(route.request().url());
    const url = new URL(target);
    url.port = relayPort;
    await route.continue({ url: url.href });
  });
  context.on('response', (res) => {
    if (!res.url().endsWith('/v1/auth/refresh')) return;
    statuses.push(res.status());
    if (res.status() === 401) release();
  });

  return {
    serverAnswered,
    statuses,
    release,
    close: () => {
      release();
      relay.close();
    },
  };
}

test.describe('세션 — 갱신이 겹칠 때', () => {
  test('갱신의 답이 오기 전에 새로고침해도 로그인이 유지된다', async ({ page, context }) => {
    await loginAsAdmin(page);
    const before = await refreshCookie(context);
    expect(before).toBeTruthy();
    const hold = await holdFirstRefresh(context);
    try {
      await context.clearCookies({ name: 'access_token' });
      await page.reload({ waitUntil: 'commit' });
      await hold.serverAnswered;
      expect(hold.statuses[0], '서버가 토큰을 바꾸지 않았다').toBeLessThan(300);
      await page.reload({ waitUntil: 'commit' });

      await expect.poll(() => hold.statuses, { timeout: 10_000 }).toContain(401);
      // 부재를 재는 시험 — 로그인 화면으로 갔다면 이 사이에 간다
      await page.waitForTimeout(3_000);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.locator('header button[aria-haspopup="menu"]')).toBeVisible();
      const after = await refreshCookie(context);
      expect(after, '새 토큰이 쿠키에 없다').toBeTruthy();
      expect(after).not.toBe(before);
    } finally {
      hold.close();
    }
  });

  test('탭 셋이 함께 갱신해도 하나씩 갱신하고 모두 로그인이 유지된다', async ({ page, context }) => {
    await loginAsAdmin(page);
    const tabs = [page, await context.newPage(), await context.newPage()];
    for (const tab of tabs.slice(1)) {
      await tab.goto('/dashboard');
      await expect(tab.locator('header button[aria-haspopup="menu"]')).toBeVisible();
    }
    const hold = await holdFirstRefresh(context);
    try {
      await context.clearCookies({ name: 'access_token' });
      await page.locator('header a[href="/notifications"]').click();
      await hold.serverAnswered;
      expect(hold.statuses[0], '서버가 토큰을 바꾸지 않았다').toBeLessThan(300);
      for (const tab of tabs.slice(1)) {
        await tab.locator('header a[href="/notifications"]').click();
      }
      await page.waitForTimeout(500);
      hold.release();

      await page.waitForTimeout(3_000);
      for (const tab of tabs) {
        await expect(tab).toHaveURL(/\/notifications$/);
        await expect(tab.getByRole('heading', { name: '알림', level: 1 })).toBeVisible();
      }
      expect(hold.statuses, '갱신이 겹쳤다').not.toContain(401);
      expect(await refreshCookie(context)).toBeTruthy();
    } finally {
      hold.close();
    }
  });
});

test.describe('관리자 로그인 화면 — 갱신이 겹칠 때', () => {
  test('겹쳐 열면 쿠키를 두고 한 번 더 오게 하고, 그래도 낡았으면 지운다', async ({ page, context }) => {
    await loginAsAdmin(page);
    // 같은 낡은 토큰으로 두 번 연다 — 브라우저 쿠키 통에 손대지 않게 요청을 직접 보낸다
    const cookie = `refresh_token=${await refreshCookie(context)}`;
    const open = (path: string) =>
      fetch(`${API_URL}${path}`, { headers: { cookie }, redirect: 'manual' });

    const winner = await open('/admin/login');
    expect(winner.headers.get('location')).toBe('/admin/security');
    const loser = await open('/admin/login');
    expect(loser.headers.get('location')).toBe('/admin/login?refreshed=1');
    expect(loser.headers.getSetCookie().join()).not.toContain('refresh_token=');

    // 새 쿠키가 끝내 안 왔으면 낡은 것을 지우고 로그인 칸을 보인다 — 맴돌지 않는다
    const again = await open('/admin/login?refreshed=1');
    expect(again.status).toBe(200);
    expect(again.headers.getSetCookie().join()).toContain('refresh_token=;');
  });
});
