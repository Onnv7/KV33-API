import { createParamDecorator } from '@nestjs/common';

export const CurrentUser = createParamDecorator((data, req) => {
  const request = req.switchToHttp().getRequest();
  return request.user?.userId;
});
