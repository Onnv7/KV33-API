import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../domain/enums';
import { RoleGuard } from './role.guard';

const guard = new RoleGuard(new Reflector());

function context(method: string, path: string, mustChangePassword = true) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        method,
        path,
        user: { role: Role.ADMIN, mustChangePassword },
      }),
    }),
    getHandler: () => function handler() {},
  } as unknown as ExecutionContext;
}

it.each([
  ['PATCH', '/auth/change-password'],
  ['GET', '/profile/me'],
  ['GET', '/auth/refresh-token'],
  ['POST', '/auth/logout'],
])('allows %s %s while password change is required', (method, path) => {
  expect(guard.canActivate(context(method, path))).toBe(true);
});

it.each([
  ['GET', '/account'],
  ['PUT', '/profile/me'],
  ['POST', '/auth/create-account'],
])('blocks %s %s while password change is required', (method, path) => {
  expect(() => guard.canActivate(context(method, path))).toThrow();
  expect(guard.canActivate(context(method, path, false))).toBe(true);
});
