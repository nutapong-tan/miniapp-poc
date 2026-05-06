import { IsString, MinLength } from 'class-validator';

export class GrantUnlockDto {
  @IsString()
  @MinLength(1)
  episodeId!: string;
}

export class SimulatePaymentDto {
  @IsString()
  @MinLength(1)
  tradeOrderId!: string;
}
