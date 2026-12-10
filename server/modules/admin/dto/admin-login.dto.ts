import { IsString, Length } from 'class-validator';

import type { AdminLoginRequest } from '@shared/api.interface';

export class AdminLoginDto implements AdminLoginRequest {
  @IsString()
  @Length(1, 64)
  username!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}
