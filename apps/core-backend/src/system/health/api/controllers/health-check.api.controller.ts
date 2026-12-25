import { Controller, Get, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  HealthCheckService,
  HealthCheck,
  PrismaHealthIndicator,
  MemoryHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { PrismaService } from '@weaver2/prisma';
import { Public } from '@weaver2/common/decorator/public.decorator';
import {
  HealthMemoryLimits,
  resolveHealthMemoryLimits,
} from '../health-memory-limits';

@ApiTags('Health')
@Controller({ path: 'health', version: '1' })
@Public()
export class HealthCheckApiController {
  private readonly logger = new Logger(HealthCheckApiController.name);
  private readonly limits: HealthMemoryLimits;

  constructor(
    private health: HealthCheckService,
    private prismaHealth: PrismaHealthIndicator,
    private memoryHealth: MemoryHealthIndicator,
    private diskHealth: DiskHealthIndicator,
    private prisma: PrismaService,
    config: ConfigService,
  ) {
    this.limits = resolveHealthMemoryLimits({
      HEALTH_HEAP_LIMIT_MB: config.get('HEALTH_HEAP_LIMIT_MB'),
      HEALTH_RSS_LIMIT_MB: config.get('HEALTH_RSS_LIMIT_MB'),
    });
    for (const name of this.limits.ignored) {
      this.logger.warn(
        `${name} 값이 양수가 아니라 무시합니다 — MB 단위 숫자로 적습니다 (예: 400)`,
      );
    }
  }

  @Get()
  @ApiOperation({ summary: '애플리케이션 헬스 상태 조회' })
  @ApiResponse({ status: 200, description: 'Health check successful' })
  @ApiResponse({ status: 503, description: 'Service unavailable' })
  @HealthCheck()
  check() {
    const { heapBytes, rssBytes } = this.limits;
    return this.health.check([
      () => this.prismaHealth.pingCheck('database', this.prisma),
      () => this.memoryHealth.checkHeap('memory_heap', heapBytes),
      // RSS 는 한도를 받았을 때만 본다 (health-memory-limits.ts)
      ...(rssBytes === undefined
        ? []
        : [() => this.memoryHealth.checkRSS('memory_rss', rssBytes)]),
      () =>
        this.diskHealth.checkStorage('storage', {
          path: '/',
          thresholdPercent: 0.95,
        }),
    ]);
  }

  @Get('/ready')
  @ApiOperation({ summary: 'Kubernetes Readiness 프로브' })
  @ApiResponse({ status: 200, description: 'Application is ready' })
  @ApiResponse({ status: 503, description: 'Application is not ready' })
  @HealthCheck()
  readiness() {
    return this.health.check([
      () => this.prismaHealth.pingCheck('database', this.prisma),
    ]);
  }

  @Get('/live')
  @ApiOperation({ summary: 'Kubernetes Liveness 프로브' })
  @ApiResponse({ status: 200, description: 'Application is alive' })
  @ApiResponse({ status: 503, description: 'Application is not alive' })
  @HealthCheck()
  liveness() {
    return this.health.check([
      () => this.memoryHealth.checkHeap('memory_heap', this.limits.heapBytes),
    ]);
  }
}
