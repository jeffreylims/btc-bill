import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import {
  BILL_SHARE_EXPIRY_HOURS,
  BILL_SHARE_MAX_VIEWS_DEFAULT,
  BILL_SHARE_MAX_VIEWS_LIMIT,
  BILL_SHARE_MAX_VIEWS_MIN,
  type CreateBillShareRequest,
} from '@shared/api.interface';

export class CreateBillShareDto implements CreateBillShareRequest {
  @IsString()
  @MaxLength(16)
  chain!: string;

  @IsString()
  @MaxLength(120)
  address!: string;

  @IsIn(BILL_SHARE_EXPIRY_HOURS)
  expiresInHours!: 24 | 168 | 720;

  @IsOptional()
  @IsInt()
  @Min(BILL_SHARE_MAX_VIEWS_MIN)
  @Max(BILL_SHARE_MAX_VIEWS_LIMIT)
  maxViews?: number = BILL_SHARE_MAX_VIEWS_DEFAULT;
}
