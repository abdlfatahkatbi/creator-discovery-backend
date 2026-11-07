import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../types/authenticated-user';

// Exported separately so it can be unit-tested without a Nest application.
export function resolveCurrentUser<K extends keyof AuthenticatedUser>(
  field: K | undefined,
  context: ExecutionContext,
): AuthenticatedUser | AuthenticatedUser[K] {
  const request = context.switchToHttp().getRequest();
  const user = request.user;

  if (!user?.userId) {
    throw new UnauthorizedException({
      code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
      message: 'Authentication required',
    });
  }

  // Copy only the contract fields: anything else added to Express.User later
  // must not leak into a controller.
  const safeUser: AuthenticatedUser = {
    userId: user.userId,
    role: user.role,
  };

  return field ? safeUser[field] : safeUser;
}

export const CurrentUser = createParamDecorator(resolveCurrentUser);
