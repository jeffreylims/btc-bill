import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import {
  ADMIN_AUDIT_ACTIONS,
  type AdminAuditAction,
} from '@shared/api.interface';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const emptyToUndefined = ({
  obj,
  key,
  value,
}: {
  obj: Record<string, unknown>;
  key: string;
  value: unknown;
}): unknown => (obj[key] === '' ? undefined : value);

export class AdminAuditQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(ADMIN_AUDIT_ACTIONS)
  action?: AdminAuditAction;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(64)
  actor?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(DATE_PATTERN, { message: '开始日期格式应为 YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(DATE_PATTERN, { message: '结束日期格式应为 YYYY-MM-DD' })
  to?: string;
}
