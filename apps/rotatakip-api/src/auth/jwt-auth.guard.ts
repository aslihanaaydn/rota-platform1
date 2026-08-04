import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './auth-user.interface';
import { AuthService } from './auth.service';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, accessToken] = authorization?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !accessToken) {
      throw new UnauthorizedException('Bearer erişim tokenı gerekli.');
    }

    request.user = await this.authService.verifyAccessToken(accessToken);
    return true;
  }
}
