import { GetProfileResponseData } from './profile.response';

import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

const PROFILE = {
  GET_PROFILE_BY_ACCOUNT_ID: {
    summary: 'Get profile data by account ID',
    status: HttpStatusCode.OK,
    dataType: GetProfileResponseData,
  },
  UPDATE_PROFILE_BY_PROFILE_ID: {
    dataType: GetProfileResponseData,
    summary: 'Update profile data by profile ID',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { PROFILE };
export const SwaggerConstant = {
  PROFILE_ID: {
    example: 'bdab203e-f28e-40e9-9fd9-cb9e7c7b462f',
    name: 'profileId',
    required: true,
    description: 'Profile ID',
  },
};
