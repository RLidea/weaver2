/**
 * 일별 방문 집계는 손으로 쓴 SQL 이라 표 · 칸 이름이 스키마와 어긋나도 형 검사가 못 잡는다.
 * 서비스가 오류를 삼켜 화면에는 빈 값만 보이므로 실제 DB 로 확인한다.
 */
import { PrismaService } from '@weaver2/prisma';
import {
  createTestApp,
  closeTestApp,
  getTestingModule,
} from './helpers/test-app.helper';
import { AnalyticsSchedulerService } from '../../src/infrastructure/analytics/analytics-scheduler.service';
import { PageViewLoggingService } from '../../src/infrastructure/analytics/page-view-logging.service';

// 다른 기록과 겹치지 않는 옛 달. generateMonthlyReport 는 30일 지난 기록을 지우므로
// 부르지 않고 리포트를 만드는 단계만 부른다.
const YEAR = 1999;
const VISITED_MONTH = 2;
const EMPTY_MONTH = 4;
const BOUNDARY_MONTH = 7;
const PAGE_URL = `/integration-analytics-${Date.now()}`;

describe('방문 집계 (Integration)', () => {
  let prisma: PrismaService;
  let createReport: (year: number, month: number) => Promise<void>;

  async function cleanup() {
    await prisma.pageView.deleteMany({ where: { pageUrl: PAGE_URL } });
    await prisma.monthlyAnalyticsReport.deleteMany({
      where: {
        year: YEAR,
        month: { in: [VISITED_MONTH, EMPTY_MONTH, BOUNDARY_MONTH] },
      },
    });
  }

  beforeAll(async () => {
    await createTestApp();
    prisma = getTestingModule().get(PrismaService);
    const scheduler = getTestingModule().get(AnalyticsSchedulerService);
    createReport = (year, month) =>
      scheduler['createMonthlyAnalyticsReport'](year, month);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await closeTestApp();
  });

  it('월간 리포트를 일별 방문 수와 함께 저장한다', async () => {
    await prisma.pageView.createMany({
      data: [
        { createdAt: new Date('1999-02-10T12:00:00Z'), referrer: null },
        {
          createdAt: new Date('1999-02-10T13:00:00Z'),
          referrer: 'https://www.google.co.kr/',
        },
        {
          createdAt: new Date('1999-02-20T12:00:00Z'),
          referrer: 'https://mybing.com/',
        },
        { createdAt: new Date('1999-03-10T12:00:00Z'), referrer: null },
      ].map((view) => ({ ...view, pageUrl: PAGE_URL })),
    });

    await createReport(YEAR, VISITED_MONTH);

    const report = await prisma.monthlyAnalyticsReport.findUniqueOrThrow({
      where: { year_month: { year: YEAR, month: VISITED_MONTH } },
    });
    expect(report.totalPageViews).toBe(3);
    expect(report.peakDailyViews).toBe(2);
    expect(report.dailyTrends).toEqual({ '1999-02-10': 2, '1999-02-20': 1 });
    expect(report.trafficSources).toEqual({
      direct: 1,
      search: 1,
      social: 0,
      referral: 1,
    });
  });

  it('서버 시간대의 첫날 새벽과 마지막 순간을 그 달의 날짜로 센다', async () => {
    await prisma.pageView.createMany({
      data: [
        new Date(YEAR, 5, 30, 23, 59, 59, 999),
        new Date(YEAR, 6, 1, 0, 0, 0),
        new Date(YEAR, 6, 31, 23, 59, 59, 999),
        new Date(YEAR, 7, 1, 0, 0, 0),
      ].map((createdAt) => ({ createdAt, pageUrl: PAGE_URL })),
    });

    await createReport(YEAR, BOUNDARY_MONTH);

    const report = await prisma.monthlyAnalyticsReport.findUniqueOrThrow({
      where: { year_month: { year: YEAR, month: BOUNDARY_MONTH } },
    });
    expect(report.totalPageViews).toBe(2);
    expect(report.dailyTrends).toEqual({ '1999-07-01': 1, '1999-07-31': 1 });
  });

  it('방문이 없던 달도 0 으로 저장한다', async () => {
    await createReport(YEAR, EMPTY_MONTH);

    const report = await prisma.monthlyAnalyticsReport.findUniqueOrThrow({
      where: { year_month: { year: YEAR, month: EMPTY_MONTH } },
    });
    expect(report.totalPageViews).toBe(0);
    expect(report.peakDailyViews).toBe(0);
    expect(report.dailyTrends).toEqual({});
  });

  it('최근 30일 추이에 오늘 방문이 날짜 글자로 들어온다', async () => {
    const view = await prisma.pageView.create({ data: { pageUrl: PAGE_URL } });
    const today = view.createdAt.toISOString().split('T')[0];

    const stats = await getTestingModule()
      .get(PageViewLoggingService)
      .getRecentPageViewStats();

    expect(stats.find((stat) => stat.date === today)?.views).toBeGreaterThan(0);
  });
});
