import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { HasAuthorize } from '../decorator/role.decorator';
import { AppError } from '../model/response-api.model';
import { ErrorResponseData } from '../constant/response.constant';
import {
  AllowAllRoles,
  AllowAllRolesMetadata,
} from '../decorator/allow-all-roles.decorator';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const allowAllRoles = this.reflector.get(
      AllowAllRolesMetadata,
      context.getHandler(),
    );

    const requiredRoles = this.reflector.get(
      HasAuthorize,
      context.getHandler(),
    );

    if (allowAllRoles) {
      if (request.user?.roles) {
        return true;
      }
      return false;
    }
    if (!requiredRoles) {
      return true;
    }

    if (!request.user?.roles) {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }

    if (!requiredRoles.some((role) => request.user.roles.includes(role))) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    }
    return true;
  }
}
