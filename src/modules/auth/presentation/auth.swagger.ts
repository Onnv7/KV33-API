import {
  LoginAccountResponseData,
  RefreshTokenResponseData,
} from './auth.response';

import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

const AUTH = {
  REGISTER: {
    summary: 'Register a new user account',
    status: HttpStatusCode.CREATED,
  },
  LOGIN: {
    summary: 'Login account',
    status: HttpStatusCode.OK,
    dataType: LoginAccountResponseData,
  },
  CHANGE_PASSWORD: {
    summary: 'Change the signed-in account password',
    status: HttpStatusCode.OK,
  },
  RESET_PASSWORD: {
    summary: 'Reset account password',
    status: HttpStatusCode.OK,
  },
  REFRESH_TOKEN: {
    summary: 'Refresh access token using refresh token',
    status: HttpStatusCode.OK,
    dataType: RefreshTokenResponseData,
  },
};
export const SwaggerSummary = { AUTH };
