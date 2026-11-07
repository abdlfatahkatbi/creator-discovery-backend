import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { Role } from '../../generated/prisma/enums';

function contextFor(user: unknown): ExecutionContext {
  const handler = () => undefined;
  const controller = class {};

  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

function guardWithRoles(roles: Role[] | undefined): RolesGuard {
  const reflector = {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows the request when no roles are declared', () => {
    expect(guardWithRoles(undefined).canActivate(contextFor(undefined))).toBe(
      true,
    );
  });

  it('allows a user whose role is required', () => {
    const guard = guardWithRoles([Role.ADMIN]);

    expect(
      guard.canActivate(contextFor({ userId: 'u1', role: Role.ADMIN })),
    ).toBe(true);
  });

  it('rejects a user whose role is not required', () => {
    const guard = guardWithRoles([Role.ADMIN]);

    expect(() =>
      guard.canActivate(contextFor({ userId: 'u1', role: Role.CREATOR })),
    ).toThrow(ForbiddenException);
  });

  it('rejects when the request carries no user', () => {
    const guard = guardWithRoles([Role.ADMIN]);

    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('reads metadata from the real Reflector, handler before class', () => {
    const reflector = new Reflector();
    const guard = new RolesGuard(reflector);
    const handler = () => undefined;
    const controller = class {};

    Reflect.defineMetadata('roles', [Role.ADMIN], handler);
    Reflect.defineMetadata('roles', [Role.CREATOR], controller);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId: 'u1', role: Role.ADMIN } }),
      }),
      getHandler: () => handler,
      getClass: () => controller,
    } as unknown as ExecutionContext;

    // Handler-level @Roles must win over controller-level @Roles.
    expect(guard.canActivate(context)).toBe(true);
  });
});
