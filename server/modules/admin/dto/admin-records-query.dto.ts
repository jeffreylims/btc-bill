import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class AdminRecordsQueryDto {
  @IsOptional()
  @Transform(({ obj, key, value }) =>
    obj[key] === '' ? undefined : value,
  )
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ obj, key, value }) =>
    obj[key] === '' ? undefined : value,
  )
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @Transform(({ obj, key, value }) =>
    obj[key] === '' ? undefined : value,
  )
  @IsString()
  @MaxLength(120)
  address?: string;

  @IsOptional()
  @Transform(({ obj, key, value }) =>
    obj[key] === '' ? undefined : value,
  )
  @Matches(DATE_PATTERN, { message: '开始日期格式应为 YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Transform(({ obj, key, value }) =>
    obj[key] === '' ? undefined : value,
  )
  @Matches(DATE_PATTERN, { message: '结束日期格式应为 YYYY-MM-DD' })
  to?: string;

  @IsOptional()
  @Transform(({ obj, key }) =>
    obj[key] === ''
      ? undefined
      : obj[key] === 'true'
        ? true
        : obj[key] === 'false'
          ? false
          : obj[key],
  )
  @IsBoolean()
  success?: boolean;
}
