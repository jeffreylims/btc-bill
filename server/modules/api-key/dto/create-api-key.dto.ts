import {
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateApiKeyDto {
  @IsString()
  @Length(1, 64, { message: '名称长度应为 1–64 个字符' })
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  quotaPerMinute?: number = 60;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000000)
  quotaTotal?: number = 10000;
}
