import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { readRequestToken } from '@server/common/utils/bearer-token';

import { ApiKeyService } from './api-key.service';
import type { ApiKeyContext } from './api-key.types';

type ApiKeyGuardRequest = Request & { apiKey?: ApiKeyContext };

/**
 * 公开接口的 API key 校验：带 Bearer key 就计入该 key 的配额，
 * 不带 key 直接放行，继续走既有 IP / 地址公开限流。
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<ApiKeyGuardRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const token = readRequestToken(
      request.headers.authorization,
      request.headers['x-api-key'],
    );
    if (!token) {
      return true;
    }
    request.apiKey = await this.apiKeyService.consume(token, response);
    return true;
  }
}
