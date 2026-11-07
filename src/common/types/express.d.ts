import type { AuthenticatedUser } from './authenticated-user';

// Passport types Request.user as Express.User, so extending Express.User is
// what makes request.user carry our JWT payload fields.
declare global {
  namespace Express {
    interface User extends AuthenticatedUser {}

    interface Request {
      requestId?: string;
    }
  }
}
