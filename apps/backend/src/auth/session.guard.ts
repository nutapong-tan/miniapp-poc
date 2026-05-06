import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

import { SessionTokenService } from './session-token.service';
import type { SessionPayload } from './auth.service';

export interface RequestWithSession {
  headers: {
    authorization?: string;
  };
  session: SessionPayload;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessionTokenService: SessionTokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const header = request.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    request.session = await this.sessionTokenService.verifyAsync(header.slice(7));
    return true;
  }
}
