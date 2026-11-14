import { createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core/services/reflector.service';

export const CurrentUser = createParamDecorator((data, req) => {
  const request = req.switchToHttp().getRequest();
  return request.user?.userId;
});
