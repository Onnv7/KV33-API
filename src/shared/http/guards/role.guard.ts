import type { UserContextType } from '../../auth-context/auth-context.provider';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HasAuthorize } from '../decorators/role.decorator';
import { AppError } from '../response.model';
import { ErrorResponseData } from '../constants/response.constant';
import { AllowAllRolesMetadata } from '../decorators/allow-all-roles.decorator';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user: UserContextType;
      method: string;
      path: string;
    }>();
    const allowed = [
      ['PATCH', '/auth/change-password'],
      ['GET', '/profile/me'],
      ['GET', '/auth/refresh-token'],
      ['POST', '/auth/logout'],
    ];
    if (
      request.user?.mustChangePassword &&
      !allowed.some(
        ([method, path]) =>
          request.method === method &&
          request.path.replace(/\/$/, '').endsWith(path),
      )
    ) {
      throw new AppError(ErrorResponseData.MUST_CHANGE_PASSWORD);
    }
    const allowAllRoles = this.reflector.get(
      AllowAllRolesMetadata,
      context.getHandler(),
    );

    const requiredRoles = this.reflector.get(
      HasAuthorize,
      context.getHandler(),
    );

    if (allowAllRoles) {
      if (request.user?.role) {
        return true;
      }
      return false;
    }
    if (!requiredRoles) {
      return true;
    }

    if (!request.user?.role) {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }

    if (!requiredRoles.includes(request.user.role)) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    }
    return true;
  }
}
