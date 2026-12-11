import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { readRequestToken } from '@server/common/utils/bearer-token';

import { AdminAuthService } from './admin-auth.service';
import { ALLOW_PENDING_PASSWORD_KEY } from './admin-guard.decorators';
import type { AdminRequest } from './admin-request.type';

/** 后台鉴权只认 Authorization: Bearer <token>，不读网页 Cookie */
@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const token = readRequestToken(
      request.headers.authorization,
      request.headers['x-admin-token'],
    );
    if (!token) {
      throw new UnauthorizedException('请先登录管理后台');
    }
    const session = await this.adminAuthService.resolveSession(token);
    request.adminSession = session;
    const allowPendingPassword = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PENDING_PASSWORD_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (session.mustChangePassword && !allowPendingPassword) {
      throw new ForbiddenException('请先修改初始口令再使用后台功能');
    }
    return true;
  }
}
