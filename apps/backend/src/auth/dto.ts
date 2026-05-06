import { IsString, MinLength } from 'class-validator';

export class SilentLoginDto {
  @IsString()
  @MinLength(1)
  code!: string;
}
