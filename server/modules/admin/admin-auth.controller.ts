import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import type {
  AdminChangePasswordResult,
  AdminLoginResult,
  AdminSessionInfo,
} from '@shared/api.interface';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { readRequestToken } from '@server/common/utils/bearer-token';

import { AdminAuthService, type AdminLoginMeta } from './admin-auth.service';
import { AllowPendingPassword } from './admin-guard.decorators';
import type {
  AdminRequest,
  AdminSessionContext,
} from './admin-request.type';
import { AdminSessionGuard } from './admin-session.guard';
import { AdminChangePasswordDto } from './dto/admin-change-password.dto';
import { AdminLoginDto } from './dto/admin-login.dto';

function loginMeta(request: Request): AdminLoginMeta {
  const rawIp = getClientIp(request);
  return { rawIp, ipMasked: maskIp(rawIp) };
}

function requireSession(request: AdminRequest): AdminSessionContext {
  const session = request.adminSession;
  if (!session) {
    throw new UnauthorizedException('请先登录管理后台');
  }
  return session;
}

@Controller('api/admin/v1/auth')
export class AdminAuthV1Controller {
  constructor(protected readonly adminAuthService: AdminAuthService) {}

  /** 登录成功后返回会话 token，之后所有后台请求带 Authorization: Bearer */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
  ): Promise<AdminLoginResult> {
    return this.adminAuthService.login(
      dto.username,
      dto.password,
      loginMeta(req),
    );
  }

  @Get('session')
  @UseGuards(AdminSessionGuard)
  @AllowPendingPassword()
  getSession(@Req() req: AdminRequest): AdminSessionInfo {
    const session = requireSession(req);
    return {
      username: session.username,
      expiresAt: session.expiresAt.toISOString(),
      mustChangePassword: session.mustChangePassword,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AdminSessionGuard)
  @AllowPendingPassword()
  async logout(@Req() req: Request): Promise<{ success: boolean }> {
    const token = readRequestToken(
      req.headers.authorization,
      req.headers['x-admin-token'],
    );
    await this.adminAuthService.logout(token);
    return { success: true };
  }

  /** 改密后旧 token 全部失效，返回重新签发的 token */
  @Post('password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AdminSessionGuard)
  @AllowPendingPassword()
  async changePassword(
    @Req() req: AdminRequest,
    @Body() dto: AdminChangePasswordDto,
  ): Promise<AdminChangePasswordResult> {
    return this.adminAuthService.changePassword(
      requireSession(req),
      dto.currentPassword,
      dto.newPassword,
      loginMeta(req),
    );
  }
}

/** 旧后台登录路径，保留兼容转发 */
@Controller('api/admin/auth')
export class AdminAuthController extends AdminAuthV1Controller {
  constructor(adminAuthService: AdminAuthService) {
    super(adminAuthService);
  }
}
