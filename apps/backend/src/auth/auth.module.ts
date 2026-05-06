import { Module } from '@nestjs/common';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionGuard } from './session.guard';
import { SessionTokenService } from './session-token.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, SessionTokenService],
  exports: [AuthService, SessionGuard, SessionTokenService],
})
export class AuthModule {}
