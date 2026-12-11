import { IsIn, IsString, MinLength } from 'class-validator';

const VERDICT_CHAIN_KEYS = ['btc', 'eth', 'tron', 'sol', 'gram'] as const;

export class VerdictQueryDto {
  @IsIn([...VERDICT_CHAIN_KEYS])
  chain!: 'btc' | 'eth' | 'tron' | 'sol' | 'gram';

  @IsString()
  @MinLength(1)
  address!: string;
}
