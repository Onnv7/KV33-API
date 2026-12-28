import {
  GetAllAccountsResponseData,
  GetAccountByIdResponseData,
} from './account.response';

import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

const ACCOUNT = {
  GET_ALL_ACCOUNTS: {
    dataType: GetAllAccountsResponseData,
    summary: 'Get account list',
    status: HttpStatusCode.OK,
  },
  GET_ACCOUNT_BY_ID: {
    dataType: GetAccountByIdResponseData,
    summary: 'Get account by ID',
    status: HttpStatusCode.OK,
  },
  UPDATE_ACCOUNT: {
    summary: 'Update account details and role',
    status: HttpStatusCode.OK,
  },
  UPDATE_ACCOUNT_STATUS: {
    summary: 'Update account status',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { ACCOUNT };
