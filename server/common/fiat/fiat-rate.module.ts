import { Global, Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { FiatRateService } from './fiat-rate.service';

/** 全局汇率模块：注入后任意业务模块都可取 USD/CNY 参考汇率 */
@Global()
@Module({
  imports: [HttpModule.register({ timeout: 10_000 })],
  providers: [FiatRateService],
  exports: [FiatRateService],
})
export class FiatRateModule {}
