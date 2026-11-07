// Guard that activates the JWT strategy on any route it protects.
import { Injectable, UnauthorizedException } from '@nestjs/common'; // FIX: for unified error shape
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  // FIX: override to return unified {code, message} shape instead of Passport's default 401
  handleRequest(err: any, user: any, _info: any) {
    if (err || !user) {
      throw new UnauthorizedException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Authentication required',
      });
    }
    return user;
  }
}
