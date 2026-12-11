import { IsString, Length } from 'class-validator';

import type { AdminChangePasswordRequest } from '@shared/api.interface';

export class AdminChangePasswordDto implements AdminChangePasswordRequest {
  @IsString()
  @Length(1, 128)
  currentPassword!: string;

  @IsString()
  @Length(8, 64)
  newPassword!: string;
}
