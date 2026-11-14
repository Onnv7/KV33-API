import { Reflector } from '@nestjs/core';
import { Role } from '../constant/enum.constant';

export const HasAuthorize = Reflector.createDecorator<Role[]>();
