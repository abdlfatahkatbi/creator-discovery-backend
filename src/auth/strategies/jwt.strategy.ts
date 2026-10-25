import { Injectable, UnauthorizedException } from '@nestjs/common'; // FIX: needed for blocked/deleted check
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service'; // FIX: to verify user still exists and is not blocked

// Payload shape encoded inside the access token.
interface JwtPayload {
  sub: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    // FIX: inject Prisma to validate user on every request
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET as string,
    });
  }

  // FIX: now async — checks DB that user still exists and is not blocked
  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      // FIX: fetch user to ensure they still exist
      where: { id: payload.sub },
      select: { id: true, status: true },
    });
    if (!user) {
      // FIX: token belongs to a deleted user — reject
      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid credentials',
      });
    }
    if (user.status === 'BLOCKED') {
      // FIX: blocked users must not pass even with a valid old token
      throw new UnauthorizedException({
        code: 'ACCOUNT_BLOCKED_AUTH',
        message: 'Account is blocked',
      });
    }
    return { userId: payload.sub, role: payload.role };
  }
}
