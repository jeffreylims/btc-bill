import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import type {
  AdminApiKeyList,
  AdminCreateApiKeyResult,
} from '@shared/api.interface';

import { AdminSessionGuard } from '@server/modules/admin/admin-session.guard';
import type {
  AdminRequest,
  AdminSessionContext,
} from '@server/modules/admin/admin-request.type';

import { ApiKeyService } from './api-key.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';

function requireSession(request: AdminRequest): AdminSessionContext {
  const session = request.adminSession;
  if (!session) {
    throw new UnauthorizedException('请先登录管理后台');
  }
  return session;
}

@Controller('api/admin/v1/api-keys')
@UseGuards(AdminSessionGuard)
export class ApiKeyAdminController {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  @Get()
  async list(): Promise<AdminApiKeyList> {
    const items = await this.apiKeyService.list();
    return { items };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateApiKeyDto,
    @Req() req: AdminRequest,
  ): Promise<AdminCreateApiKeyResult> {
    const session = requireSession(req);
    return this.apiKeyService.create(
      {
        name: dto.name,
        quotaPerMinute: dto.quotaPerMinute ?? 60,
        quotaTotal: dto.quotaTotal ?? 10000,
      },
      session.username,
      maskIp(getClientIp(req)),
    );
  }

  @Put(':id/revoke')
  async revoke(
    @Param('id') id: string,
    @Req() req: AdminRequest,
  ): Promise<{ success: boolean }> {
    const session = requireSession(req);
    await this.apiKeyService.revoke(
      id,
      session.username,
      maskIp(getClientIp(req)),
    );
    return { success: true };
  }
}
