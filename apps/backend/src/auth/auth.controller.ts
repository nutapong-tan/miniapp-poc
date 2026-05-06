import { Body, Controller, Post } from '@nestjs/common';

import { AuthService } from './auth.service';
import { SilentLoginDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('tt-silent-login')
  async silentLogin(@Body() dto: SilentLoginDto) {
    return this.authService.silentLogin(dto.code);
  }
}
