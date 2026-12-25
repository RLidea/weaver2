import { getHeapStatistics } from 'node:v8';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_HEAP_LIMIT_RATIO } from '../health-memory-limits';
import { HealthCheckApiController } from './health-check.api.controller';

const MB = 1024 * 1024;
const DEFAULT_HEAP_BYTES = Math.floor(
  getHeapStatistics().heap_size_limit * DEFAULT_HEAP_LIMIT_RATIO,
);

function build(env: Record<string, unknown> = {}) {
  // terminus 의 HealthCheckService 대신, 받은 검사 함수를 차례로 불러 주기만 한다
  const health = {
    check: jest.fn(async (indicators: Array<() => unknown>) => {
      for (const indicator of indicators) await indicator();
      return { status: 'ok' };
    }),
  };
  const prismaHealth = { pingCheck: jest.fn() };
  const memoryHealth = { checkHeap: jest.fn(), checkRSS: jest.fn() };
  const diskHealth = { checkStorage: jest.fn() };
  const config = {
    get: (key: string) => env[key],
  } as unknown as ConfigService;

  const controller = new HealthCheckApiController(
    health as never,
    prismaHealth as never,
    memoryHealth as never,
    diskHealth as never,
    {} as never,
    config,
  );
  return { controller, prismaHealth, memoryHealth, diskHealth };
}

describe('HealthCheckApiController — 메모리 한도', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  describe('한도를 적지 않았을 때', () => {
    it('힙 한도는 V8 힙 상한의 80% 다', async () => {
      const { controller, memoryHealth } = build();

      await controller.check();

      expect(memoryHealth.checkHeap).toHaveBeenCalledWith(
        'memory_heap',
        DEFAULT_HEAP_BYTES,
      );
    });

    it('RSS 는 검사하지 않고, DB 와 디스크는 그대로 검사한다', async () => {
      const { controller, memoryHealth, prismaHealth, diskHealth } = build();

      await controller.check();

      expect(memoryHealth.checkRSS).not.toHaveBeenCalled();
      expect(prismaHealth.pingCheck).toHaveBeenCalledTimes(1);
      expect(diskHealth.checkStorage).toHaveBeenCalledTimes(1);
      expect(warn).not.toHaveBeenCalled();
    });

    it('빈 문자열은 적지 않은 것으로 본다 (.env 의 「KEY=」)', async () => {
      const { controller, memoryHealth } = build({
        HEALTH_HEAP_LIMIT_MB: '',
        HEALTH_RSS_LIMIT_MB: '',
      });

      await controller.check();

      expect(memoryHealth.checkHeap).toHaveBeenCalledWith(
        'memory_heap',
        DEFAULT_HEAP_BYTES,
      );
      expect(memoryHealth.checkRSS).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('한도를 적었을 때', () => {
    it('HEALTH_HEAP_LIMIT_MB 를 전체 헬스와 liveness 가 함께 쓴다', async () => {
      const { controller, memoryHealth } = build({
        HEALTH_HEAP_LIMIT_MB: '300',
      });

      await controller.check();
      await controller.liveness();

      expect(memoryHealth.checkHeap).toHaveBeenCalledTimes(2);
      expect(memoryHealth.checkHeap).toHaveBeenNthCalledWith(
        1,
        'memory_heap',
        300 * MB,
      );
      expect(memoryHealth.checkHeap).toHaveBeenNthCalledWith(
        2,
        'memory_heap',
        300 * MB,
      );
    });

    it('HEALTH_RSS_LIMIT_MB 를 적으면 그 값으로 RSS 를 검사한다', async () => {
      const { controller, memoryHealth } = build({
        HEALTH_RSS_LIMIT_MB: '400',
      });

      await controller.check();

      expect(memoryHealth.checkRSS).toHaveBeenCalledWith(
        'memory_rss',
        400 * MB,
      );
    });
  });

  describe('읽을 수 없는 값을 적었을 때', () => {
    it.each(['400MB', '0', '-5', 'abc'])(
      '「%s」 는 무시하고 경고를 남긴다',
      async (value) => {
        const { controller, memoryHealth } = build({
          HEALTH_HEAP_LIMIT_MB: value,
          HEALTH_RSS_LIMIT_MB: value,
        });

        await controller.check();

        expect(memoryHealth.checkHeap).toHaveBeenCalledWith(
          'memory_heap',
          DEFAULT_HEAP_BYTES,
        );
        expect(memoryHealth.checkRSS).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(2);
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('HEALTH_HEAP_LIMIT_MB'),
        );
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('HEALTH_RSS_LIMIT_MB'),
        );
      },
    );
  });

  it('readiness 는 메모리를 보지 않고 DB 만 본다', async () => {
    const { controller, memoryHealth, prismaHealth } = build({
      HEALTH_RSS_LIMIT_MB: '400',
    });

    await controller.readiness();

    expect(prismaHealth.pingCheck).toHaveBeenCalledTimes(1);
    expect(memoryHealth.checkHeap).not.toHaveBeenCalled();
    expect(memoryHealth.checkRSS).not.toHaveBeenCalled();
  });
});
