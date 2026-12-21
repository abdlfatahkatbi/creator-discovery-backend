import { IsEmail } from 'class-validator';

// Same shape as RequestPasswordResetDto on purpose — no token, no login
// needed, just the email. This is what breaks the "chicken and egg" problem:
// someone who can't log in yet (because they're unverified) can still ask
// for a fresh code using only their email.
export class RequestEmailVerificationDto {
  @IsEmail()
  email: string;
}
