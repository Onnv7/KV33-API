import { HttpStatusCode } from '../../../shared/http/constants/http.constant';

import { GetInspectionScheduleList } from './inspection.response';
import {
  FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../../../shared/domain/enums';
const INSPECTION = {
  CREATE_INSPECTION_SCHEDULE: {
    summary: 'Create inspection schedule list',
    status: HttpStatusCode.OK,
  },
  CREATE_INSPECTION_REPORT: {
    summary: 'Create inspection report',
    status: HttpStatusCode.OK,
  },
  GET_INSPECTION_SCHEDULE_LIST: {
    dataType: GetInspectionScheduleList,
    summary: 'Get inspection schedule list',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { INSPECTION };
export const SwaggerBody = {
  INSPECTION_TYPE: {
    name: 'type',
    example: InspectionType.PERIODIC,
    description: 'Inspection type',
    enumName: 'InspectionType',
    type: InspectionType,
  },
  FACILITY_STATUS: {
    name: 'type',
    example: FacilityStatus.ACTIVE,
    description: 'Facility status',
    enumName: 'FacilityStatus',
    type: FacilityStatus,
  },
  INSPECTION_DATE: {
    name: 'date',
    example: '2026-11-22T00:00:00.000Z',
    type: String,
    format: 'date-time',
  },
  FACILITY_ID: {
    example: '6af76fee-3e95-47b4-984f-b1839ee4209c',
    name: 'facilityId',
  },
  ACCOUNT_ID: {
    name: 'accountId',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
  PROFILE_ID: {
    example: 'bdab203e-f28e-40e9-9fd9-cb9e7c7b462f',
    name: 'profileId',
  },
  INDUSTRY_ID: {
    example: '19b6a5bc-7986-4652-a648-d1aa556c2cca',
    name: 'industryId',
  },
  INSPECTION_ID: {
    example: '19b6a5bc-7986-4652-a648-d1aa556c2cca',
    name: 'inspectionId',
  },
  HAS_INSURANCE: {
    example: false,
    name: 'hasInsurance',
  },
  GUIDELINE_COUNT: {
    name: 'guidelineCount',
    example: 7,
  },
  NOTE: {
    name: 'note',
    example: 'This is a note',
  },
};

export const SwaggerQuery = {
  FROM_DATE: {
    name: 'from',
    description: 'From date',
    example: '2026-11-19T00:00:00.000Z',
    type: String,
    format: 'date-time',
  },
  TO_DATE: {
    name: 'to',
    description: 'To date',
    example: '2026-12-22T00:00:00.000Z',
    type: String,
    format: 'date-time',
  },
  INSPECTION_STATUS_LIST: {
    name: 'status',
    enum: InspectionStatus,
    example: [InspectionStatus.DUE_TODAY],
    description: 'Inspection status',
    type: String,
    isArray: true,
  },
};
