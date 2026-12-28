import { HttpStatusCode } from '../../../shared/http/constants/http.constant';
import { GetProfileResponseData } from './profile.response';

const PROFILE = {
  GET_ME: {
    summary: 'Get the signed-in account profile',
    status: HttpStatusCode.OK,
    dataType: GetProfileResponseData,
  },
  UPDATE_ME: {
    summary: 'Update the signed-in account contact details and birth date',
    status: HttpStatusCode.OK,
  },
};

export const SwaggerSummary = { PROFILE };
