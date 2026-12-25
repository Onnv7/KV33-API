import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

import {
  GetFieldStatisticResponse,
  GetIndustryListResponse,
} from './industry.response';

const INDUSTRY = {
  GET_INDUSTRY_LIST: {
    dataType: GetIndustryListResponse,
    summary: 'Get industry list',
    status: HttpStatusCode.OK,
  },
  UPDATE_INDUSTRY_LIST: {
    summary: 'Update industry list by field ID',
    status: HttpStatusCode.OK,
  },
  GET_INDUSTRY_STATISTIC_LIST: {
    dataType: [GetFieldStatisticResponse],
    summary: 'Get industry statistic list',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { INDUSTRY };
