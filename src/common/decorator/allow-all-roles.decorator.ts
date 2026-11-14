import { SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core/services/reflector.service';

export const AllowAllRolesMetadata = Reflector.createDecorator<boolean>();

export const AllowAllRoles = () => AllowAllRolesMetadata(true);
