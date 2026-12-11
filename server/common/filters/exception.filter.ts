import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { env } from '../config/env';
import { BusinessException } from '../interfaces/exception.interface';
import { HTTP_STATUS_TO_RESPONSE_CODE_MAP, ResponseCode } from '../constants/api_response_code';
import { ApiErrorResponse } from '../interfaces/api_response.interface';

// 对象型 HttpException 的 message 由 Nest 默认填成「Http Exception」，
// 优先取响应体里调用方写入的人话文案，再退回异常自身描述。
const resolveHttpExceptionMessage = (
  exceptionResponse: string | object,
  fallback: string,
): string => {
  if (typeof exceptionResponse === 'string') {
    return exceptionResponse;
  }
  const body = exceptionResponse as {
    error?: { message?: unknown };
    message?: unknown;
  };
  const candidates = [body.error?.message, body.message];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate;
    }
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate.map((item: unknown) => String(item)).join('；');
    }
  }
  return fallback;
};

// 全局异常过滤器，用于捕获所有未处理的异常
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
     
    // 如果响应头已发送，则不处理
    if (response.headersSent) {
      return;
    }

    let errorResponse: Omit<ApiErrorResponse, 'httpStatus'>;
    let httpStatus: HttpStatus;

    if (exception instanceof BusinessException) {
      // 业务异常
      httpStatus = exception.httpStatus;
      errorResponse = {
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
          fieldErrors: exception.fieldErrors,
          timestamp: Date.now(),
        },
      };
    } else if (exception instanceof HttpException) {
      // HTTP异常
      httpStatus = exception.getStatus() as HttpStatus;
      const exceptionResponse = exception.getResponse();

      errorResponse = {
        error: {
          code: HTTP_STATUS_TO_RESPONSE_CODE_MAP[httpStatus],
          message: resolveHttpExceptionMessage(exceptionResponse, exception.message),
          details: typeof exceptionResponse === 'object' ? JSON.stringify(exceptionResponse) : undefined,
          timestamp: Date.now(),
        },
      };
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      (exception as { code?: unknown }).code === '22P02'
    ) {
      // Postgres invalid_text_representation：路径/查询参数与列类型不匹配（最常见是非法 UUID）
      // 与「合法 UUID 但记录不存在」走同一条 not-found 语义，避免 500 噪声
      httpStatus = HttpStatus.NOT_FOUND;
      errorResponse = {
        error: {
          code: ResponseCode.NOT_FOUND,
          message: '资源不存在',
          timestamp: Date.now(),
        },
      };
    } else {
      // 未知异常
      httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
      const cause = (exception as Error).cause;
      errorResponse = {
        error: {
          code: ResponseCode.INTERNAL_ERROR,
          message: '服务器内部错误',
          // production 不下发堆栈与内部错误正文，避免暴露调试信息
          stack: env.isProduction ? undefined : (exception as Error).stack,
          // 开发态显式保留不可枚举的 message；发布态保持原有序列化，避免暴露内部响应正文。
          cause:
            cause instanceof Error && !env.isProduction
              ? { ...cause, message: cause.message }
              : cause,
          timestamp: Date.now(),
        },
      };
    }

    response.status(httpStatus).json({
      error: { ...errorResponse.error, httpStatus },
    });
  }
}
