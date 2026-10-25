// Startup check: the app refuses to run if environment variables are missing or malformed.
// It prints variable NAMES only, never values (they may be secrets).

const MIN_SECRET_LENGTH = 32;

// Simple durations only: a number followed by s, m, h, or d (e.g. "15m", "7d").
const DURATION_PATTERN = /^\d+[smhd]$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REQUIRED_VARS = [
  'DATABASE_URL',
  'NODE_ENV',
  'CORS_ALLOWED_ORIGINS',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_ACTION_SECRET',
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_EXPIRES_IN',
  'FRONTEND_URL',
  'MAIL_HOST',
  'MAIL_PORT',
  'MAIL_USER',
  'MAIL_PASS',
  'MAIL_FROM',
] as const;

const SECRET_VARS = [
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_ACTION_SECRET',
] as const;

const DURATION_VARS = [
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_EXPIRES_IN',
] as const;

// Returns true when the value is a whole number between 1 and 65535.
function isValidPort(value: string): boolean {
  const port = Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

// Reads CORS_ALLOWED_ORIGINS (comma-separated) and returns a clean list of origins.
export function getAllowedOrigins(): string[] {
  return (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

// Collects every problem, prints them all, and stops the process if any exist.
export function validateEnv(): void {
  const errors: string[] = [];

  // 1) Every required variable must exist and not be empty.
  for (const name of REQUIRED_VARS) {
    const value = process.env[name];
    if (value === undefined || value.trim() === '') {
      errors.push(`${name} is missing or empty`);
    }
  }

  // 2) Signing secrets must be long enough.
  for (const name of SECRET_VARS) {
    const value = process.env[name];
    if (value && value.length < MIN_SECRET_LENGTH) {
      errors.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters`);
    }
  }

  // 3) The three secrets must all be different from each other.
  const secrets = SECRET_VARS.map((name) => process.env[name]).filter(Boolean);
  if (new Set(secrets).size !== secrets.length) {
    errors.push(
      'JWT_ACCESS_SECRET, JWT_REFRESH_SECRET and JWT_ACTION_SECRET must all be different',
    );
  }

  // 4) Token lifetimes must include a unit (a bare number would be read as milliseconds).
  for (const name of DURATION_VARS) {
    const value = process.env[name];
    if (value && !DURATION_PATTERN.test(value)) {
      errors.push(`${name} must look like "15m", "24h" or "7d"`);
    }
  }

  // 5) Ports must be valid. PORT is optional, MAIL_PORT is required.
  const mailPort = process.env.MAIL_PORT;
  if (mailPort && !isValidPort(mailPort)) {
    errors.push('MAIL_PORT must be a number between 1 and 65535');
  }
  const appPort = process.env.PORT;
  if (appPort && !isValidPort(appPort)) {
    errors.push('PORT must be a number between 1 and 65535');
  }

  // 6) FRONTEND_URL must be a valid URL without a trailing slash,
  //    because links are built as `${FRONTEND_URL}/path`.
  const frontendUrl = process.env.FRONTEND_URL;
  if (frontendUrl) {
    try {
      new URL(frontendUrl);
    } catch {
      errors.push('FRONTEND_URL must be a valid URL');
    }
    if (frontendUrl.endsWith('/')) {
      errors.push('FRONTEND_URL must not end with a slash');
    }
  }

  // 7) DATABASE_URL must point to PostgreSQL.
  const databaseUrl = process.env.DATABASE_URL;
  if (
    databaseUrl &&
    !databaseUrl.startsWith('postgresql://') &&
    !databaseUrl.startsWith('postgres://')
  ) {
    errors.push('DATABASE_URL must start with postgresql://');
  }

  // 8) NODE_ENV must be one of the two environments the contract defines.
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv && nodeEnv !== 'development' && nodeEnv !== 'production') {
    errors.push('NODE_ENV must be "development" or "production"');
  }

  // 9) Each CORS origin must be a bare origin: scheme + host (+ port), no path, no trailing slash.
  const rawCors = process.env.CORS_ALLOWED_ORIGINS ?? '';
  const allowedOrigins = getAllowedOrigins();
  if (rawCors.trim() !== '' && allowedOrigins.length === 0) {
    errors.push('CORS_ALLOWED_ORIGINS is set but contains no valid origin');
  }
  for (const origin of allowedOrigins) {
    let isValid = false;
    try {
      isValid = new URL(origin).origin === origin;
    } catch {
      isValid = false;
    }
    if (!isValid) {
      errors.push(
        `CORS_ALLOWED_ORIGINS contains an invalid origin: ${origin} (expected e.g. https://app.example.com)`,
      );
    }
  }

  const mailFrom = process.env.MAIL_FROM;
  if (mailFrom && !EMAIL_PATTERN.test(mailFrom)) {
    errors.push('MAIL_FROM must be a valid email address');
  }

  if (errors.length > 0) {
    console.error('Invalid environment configuration:');
    for (const error of errors) {
      console.error(` - ${error}`);
    }
    process.exit(1);
  }
}
