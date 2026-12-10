import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { AdminAuthService } from './admin-auth.service';
import {
  ADMIN_SESSION_COOKIE,
  readCookie,
} from './admin-cookie';
import type { AdminRequest } from './admin-request.type';

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const token = readCookie(
      request.headers.cookie,
      ADMIN_SESSION_COOKIE,
    );
    if (!token) {
      throw new UnauthorizedException('请先登录管理后台');
    }
    request.adminSession = await this.adminAuthService.resolveSession(
      token,
    );
    return true;
  }
}
