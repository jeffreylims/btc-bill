import { IsBoolean, IsString } from 'class-validator';

export class AdminUpstreamFaultDto {
  @IsString()
  sourceId!: string;

  @IsBoolean()
  down!: boolean;
}
