import { Global, Module, OnModuleInit } from '@nestjs/common';

import { DatabaseModule } from '@server/database/db.module';

import { CounterService } from './counter.service';

/** 旧事件保留时长：24 小时，覆盖所有统计窗口 */
const RETAIN_MS = 24 * 60 * 60 * 1000;
/** 清理周期：每 6 小时跑一次 */
const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

/**
 * 全局计数模块：注入后任意业务模块都可使用 CounterService。
 * 启动后挂一个定时器清理过期事件，避免事件表无限膨胀。
 */
@Global()
@Module({
  imports: [DatabaseModule],
  providers: [CounterService],
  exports: [CounterService],
})
export class CounterModule implements OnModuleInit {
  constructor(private readonly counters: CounterService) {}

  onModuleInit(): void {
    // 立即先清一次，随后按周期清理
    void this.counters.purge(RETAIN_MS);
    setInterval(() => {
      void this.counters.purge(RETAIN_MS);
    }, PURGE_INTERVAL_MS);
  }
}
