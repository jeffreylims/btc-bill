import { IsIn, IsString, MinLength } from 'class-validator';

const VERDICT_CHAIN_KEYS = ['btc', 'eth', 'tron', 'sol'] as const;

export class VerdictQueryDto {
  @IsIn([...VERDICT_CHAIN_KEYS])
  chain!: 'btc' | 'eth' | 'tron' | 'sol';

  @IsString()
  @MinLength(1)
  address!: string;
}
