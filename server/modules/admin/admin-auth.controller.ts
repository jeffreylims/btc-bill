import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import type { AdminSessionInfo } from '@shared/api.interface';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';

import { AdminAuthService, type AdminLoginMeta } from './admin-auth.service';
import {
  ADMIN_COOKIE_OPTIONS,
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  readCookie,
} from './admin-cookie';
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

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSessionInfo> {
    const result = await this.adminAuthService.login(
      dto.username,
      dto.password,
      loginMeta(req),
    );
    res.cookie(ADMIN_SESSION_COOKIE, result.token, {
      ...ADMIN_COOKIE_OPTIONS,
      maxAge: ADMIN_SESSION_TTL_MS,
    });
    return result.session;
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
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    const token = readCookie(req.headers.cookie, ADMIN_SESSION_COOKIE);
    await this.adminAuthService.logout(token);
    // 清理时必须带同一个 Domain，否则浏览器删不掉子域那份 Cookie
    res.clearCookie(ADMIN_SESSION_COOKIE, {
      path: ADMIN_COOKIE_OPTIONS.path,
      domain: ADMIN_COOKIE_OPTIONS.domain,
    });
    return { success: true };
  }

  @Post('password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AdminSessionGuard)
  @AllowPendingPassword()
  async changePassword(
    @Req() req: AdminRequest,
    @Body() dto: AdminChangePasswordDto,
  ): Promise<AdminSessionInfo> {
    return this.adminAuthService.changePassword(
      requireSession(req),
      dto.currentPassword,
      dto.newPassword,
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
