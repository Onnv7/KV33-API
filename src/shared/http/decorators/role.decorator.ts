import { Reflector } from '@nestjs/core';
import { Role } from '../../domain/enums';

export const HasAuthorize = Reflector.createDecorator<Role[]>();
