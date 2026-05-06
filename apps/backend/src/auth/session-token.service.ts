import { createHmac, timingSafeEqual } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { SessionPayload } from './auth.service';

interface SessionTokenPayload extends SessionPayload {
  exp: number;
}

@Injectable()
export class SessionTokenService {
  private readonly secret: string;
  private readonly expiresInMs: number;

  constructor(config: ConfigService) {
    this.secret = config.get<string>('SESSION_JWT_SECRET', 'miniapp-local-dev-secret');
    this.expiresInMs = parseDurationToMilliseconds(config.get<string>('SESSION_JWT_EXPIRES_IN', '7d'));
  }

  async signAsync(payload: SessionPayload): Promise<string> {
    const header = encodeSegment({
      alg: 'HS256',
      typ: 'JWT',
    });
    const body = encodeSegment({
      ...payload,
      exp: Math.floor((Date.now() + this.expiresInMs) / 1000),
    });
    const content = `${header}.${body}`;
    const signature = sign(content, this.secret);

    return `${content}.${signature}`;
  }

  async verifyAsync(token: string): Promise<SessionPayload> {
    const [header, body, signature] = token.split('.');
    if (!header || !body || !signature) {
      throw new UnauthorizedException('Malformed session token');
    }

    const expected = sign(`${header}.${body}`, this.secret);
    if (!safeCompare(signature, expected)) {
      throw new UnauthorizedException('Invalid session token signature');
    }

    const payload = decodeSegment<SessionTokenPayload>(body);
    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      throw new UnauthorizedException('Expired session token');
    }

    return {
      sub: payload.sub,
      ttOpenId: payload.ttOpenId,
    };
  }

  decode<T>(token: string): T {
    const [, body] = token.split('.');
    if (!body) {
      throw new UnauthorizedException('Malformed session token');
    }

    return decodeSegment<T>(body);
  }
}

function encodeSegment(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodeSegment<T>(value: string): T {
  return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as T;
}

function sign(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

function safeCompare(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

function parseDurationToMilliseconds(value: string) {
  const normalized = value.trim();
  const match = normalized.match(/^(\d+)([smhd])$/i);
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return 7 * 24 * 60 * 60 * 1000;
  }
}
