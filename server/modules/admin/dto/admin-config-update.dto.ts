import { IsObject } from 'class-validator';

export class AdminConfigUpdateDto {
  @IsObject()
  value!: Record<string, unknown>;
}
