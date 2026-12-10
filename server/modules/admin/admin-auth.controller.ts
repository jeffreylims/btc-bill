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
} from '@nestjs/common';
import type { Request, Response } from 'express';

import type { AdminSessionInfo } from '@shared/api.interface';

import { AdminAuthService } from './admin-auth.service';
import {
  ADMIN_COOKIE_OPTIONS,
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  readCookie,
} from './admin-cookie';
import { AdminLoginDto } from './dto/admin-login.dto';

@Controller('api/admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: AdminLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSessionInfo> {
    const result = await this.adminAuthService.login(
      dto.username,
      dto.password,
    );
    res.cookie(ADMIN_SESSION_COOKIE, result.token, {
      ...ADMIN_COOKIE_OPTIONS,
      maxAge: ADMIN_SESSION_TTL_MS,
    });
    return result.session;
  }

  @Get('session')
  async getSession(@Req() req: Request): Promise<AdminSessionInfo> {
    const token = readCookie(
      req.headers.cookie,
      ADMIN_SESSION_COOKIE,
    );
    if (!token) {
      throw new UnauthorizedException('请先登录管理后台');
    }
    const session = await this.adminAuthService.resolveSession(token);
    return {
      username: session.username,
      expiresAt: session.expiresAt.toISOString(),
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    const token = readCookie(
      req.headers.cookie,
      ADMIN_SESSION_COOKIE,
    );
    await this.adminAuthService.logout(token);
    res.clearCookie(ADMIN_SESSION_COOKIE, { path: '/' });
    return { success: true };
  }
}
