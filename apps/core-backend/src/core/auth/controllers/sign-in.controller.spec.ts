import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { SignInCompletionService } from '../services/sign-in-completion.service';
import {
  RefreshRaceLostException,
  type SignInService,
} from '../services/sign-in.service';
import { SignInController } from './sign-in.controller';

// 이 시험이 쓰지 않는 ESM 의존(2단계 인증)을 끌고 오지 않게
jest.mock('../services/sign-in-completion.service', () => ({
  SignInCompletionService: class {},
}));

/**
 * 겹친 갱신의 401 이 쿠키를 지우면, 먼저 간 갱신이 방금 받은 새 토큰까지 사라져 모든 탭이 로그아웃된다.
 * 그 밖의 거절은 여전히 지워야 한다 — 안 지우면 화면이 /login ↔ /dashboard 사이에서 멈춘다.
 */
describe('SignInController.refresh — 거절과 쿠키', () => {
  const refreshWith = async (error: Error) => {
    const controller = new SignInController(
      {
        refresh: jest.fn().mockRejectedValue(error),
      } as unknown as SignInService,
      {} as SignInCompletionService,
      { get: jest.fn() } as unknown as ConfigService,
    );
    const clearCookie = jest.fn();
    const req = {
      cookies: { refresh_token: 'stale-token-0123456789' },
      headers: {},
    } as unknown as Request;
    const res = { clearCookie, cookie: jest.fn() } as unknown as Response;
    await expect(controller.refresh(req, res)).rejects.toBe(error);
    return clearCookie;
  };

  it('겹친 갱신이면 쿠키를 둔다', async () => {
    expect(
      await refreshWith(new RefreshRaceLostException()),
    ).not.toHaveBeenCalled();
  });

  it('만료 · 도난으로 거절하면 쿠키를 지운다', async () => {
    expect(
      await refreshWith(new UnauthorizedException('Invalid')),
    ).toHaveBeenCalledWith('refresh_token', expect.anything());
  });

  it('겹친 갱신의 401 은 화면이 알아볼 까닭을 싣는다', () => {
    const e = new RefreshRaceLostException();
    expect(e.getStatus()).toBe(401);
    expect(e.getResponse()).toMatchObject({ reason: 'REFRESH_RACE' });
  });
});
