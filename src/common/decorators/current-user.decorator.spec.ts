import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { resolveCurrentUser } from './current-user.decorator';
import { Role } from '../../generated/prisma/enums';

function mockContext(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('resolveCurrentUser', () => {
  it('returns the whole user when no field is requested', () => {
    const context = mockContext({ userId: 'u1', role: Role.ADMIN });

    expect(resolveCurrentUser(undefined, context)).toEqual({
      userId: 'u1',
      role: Role.ADMIN,
    });
  });

  it('returns a single field when one is requested', () => {
    const context = mockContext({ userId: 'u1', role: Role.CREATOR });

    expect(resolveCurrentUser('userId', context)).toBe('u1');
    expect(resolveCurrentUser('role', context)).toBe(Role.CREATOR);
  });

  it('drops fields that are not part of the contract', () => {
    const context = mockContext({
      userId: 'u1',
      role: Role.CREATOR,
      email: 'leak@example.com',
    });

    expect(resolveCurrentUser(undefined, context)).toEqual({
      userId: 'u1',
      role: Role.CREATOR,
    });
  });

  it('throws 401 when the request carries no user', () => {
    expect(() => resolveCurrentUser(undefined, mockContext(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('throws 401 when the user object has no id', () => {
    expect(() =>
      resolveCurrentUser(undefined, mockContext({ role: Role.CREATOR })),
    ).toThrow(UnauthorizedException);
  });
});
