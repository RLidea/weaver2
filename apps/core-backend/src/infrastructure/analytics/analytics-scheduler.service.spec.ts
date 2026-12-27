import { PrismaService } from '@weaver2/prisma';
import { AnalyticsSchedulerService } from './analytics-scheduler.service';

describe('AnalyticsSchedulerService — 방문 기록 정리', () => {
  afterEach(() => jest.useRealTimers());

  it('31일에 정리해도 그달 1일의 기록은 남긴다', async () => {
    jest.useFakeTimers({ now: new Date(2026, 0, 31, 3, 0, 0) });
    const deleteMany = jest.fn().mockResolvedValue({ count: 0 });
    const service = new AnalyticsSchedulerService({
      pageView: { deleteMany },
    } as unknown as PrismaService);

    await service.cleanupOldLogs();

    expect(deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: new Date(2026, 0, 1) } },
    });
  });
});
