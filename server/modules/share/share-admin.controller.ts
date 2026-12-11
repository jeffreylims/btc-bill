import {
  Controller,
  Get,
  Param,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import type { AdminBillShareList } from '@shared/api.interface';

import { AdminSessionGuard } from '@server/modules/admin/admin-session.guard';
import type {
  AdminRequest,
  AdminSessionContext,
} from '@server/modules/admin/admin-request.type';

import { BillShareService } from './share.service';

function requireSession(request: AdminRequest): AdminSessionContext {
  const session = request.adminSession;
  if (!session) {
    throw new UnauthorizedException('请先登录管理后台');
  }
  return session;
}

/** 后台分享管理：只列脱敏概要，撤销动作写审计 */
@Controller('api/admin/v1/shares')
@UseGuards(AdminSessionGuard)
export class BillShareAdminController {
  constructor(private readonly shareService: BillShareService) {}

  @Get()
  async list(): Promise<AdminBillShareList> {
    return this.shareService.listForAdmin();
  }

  @Put(':id/revoke')
  async revoke(
    @Param('id') id: string,
    @Req() req: AdminRequest,
  ): Promise<{ success: boolean }> {
    const session = requireSession(req);
    await this.shareService.revokeForAdmin(
      id,
      session.username,
      maskIp(getClientIp(req)),
    );
    return { success: true };
  }
}
