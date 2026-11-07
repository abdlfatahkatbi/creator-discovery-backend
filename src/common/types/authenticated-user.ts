import type { Role } from '../../generated/prisma/enums';

// Shape that JwtStrategy.validate() attaches to request.user.
export interface AuthenticatedUser {
  userId: string;
  role: Role;
}
