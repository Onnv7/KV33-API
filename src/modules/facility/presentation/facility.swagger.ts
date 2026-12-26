import {
  GetFacilityStatisticsResponse,
  GetMyFacilityStatisticsResponse,
} from './facility-statistics.response';

import { HttpStatusCode } from '../../../shared/http/constants/http.constant';
import {
  GetAllFacilityListResponse,
  GetFacilityResponse,
  GetFacilityListResponse,
} from './facility.response';
import { CreateFacilityResponse } from './facility-write.response';

import {
  FacilityAppendix,
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../shared/domain/enums';
const FACILITY = {
  CREATE_FACILITY: {
    summary: 'Create a new facility',
    status: HttpStatusCode.OK,
    dataType: CreateFacilityResponse,
  },
  CREATE_FACILITY_LIST: {
    summary: 'Create facility list',
    status: HttpStatusCode.OK,
  },
  GET_FACILITY_BY_ID: {
    summary: 'Get facility by ID',
    status: HttpStatusCode.OK,
    dataType: GetFacilityResponse,
  },
  UPDATE_FACILITY: {
    summary: 'Update facility by ID',
    status: HttpStatusCode.OK,
  },
  GET_ALL_FACILITY_LIST: {
    summary: 'Get all facility list',
    status: HttpStatusCode.OK,
    dataType: GetAllFacilityListResponse,
  },
  GET_FACILITY_LIST: {
    summary: 'Get facility list',
    status: HttpStatusCode.OK,
    dataType: GetFacilityListResponse,
  },
  GET_FACILITY_STATISTICS: {
    summary: 'Get facility statistics',
    status: HttpStatusCode.OK,
    dataType: GetFacilityStatisticsResponse,
  },
  GET_MY_FACILITY_STATISTICS: {
    summary: 'Get facility statistics by account',
    status: HttpStatusCode.OK,
    dataType: GetMyFacilityStatisticsResponse,
  },
  CREATE_FACILITY_LIST_EXCEL: {
    summary: 'Create facility list from Excel file',
    status: HttpStatusCode.OK,
  },
  DELETE_FACILITY: {
    summary: 'Delete facility by ID',
    status: HttpStatusCode.OK,
  },
  IMPORT_FACILITY_FROM_PREVIOUS_BATCH: {
    summary: 'Import facility from the previous batch',
    status: HttpStatusCode.OK,
  },
  DELETE_FACILITY_LIST: {
    summary: 'Delete all facilities',
    status: HttpStatusCode.OK,
  },
};
export const SwaggerSummary = { FACILITY };
export const SwaggerConstant = {
  INDUSTRY_ID: {
    example: '19b6a5bc-7986-4652-a648-d1aa556c2cca',
    name: 'industryId',
    required: true,
    description: 'Industry ID',
  },
  FACILITY_ID: {
    example: '6af76fee-3e95-47b4-984f-b1839ee4209c',
    name: 'facilityId',
    required: true,
    description: 'Facility ID',
  },
};
export const SwaggerQuery = {
  FACILITY_STATUS_FACILITY_FILTER: {
    name: 'status',
    enum: FacilityRecordStatus,
    example: [FacilityRecordStatus.ACTIVE, FacilityRecordStatus.NEW],
    type: String,
    isArray: true,
  },
  OWNER_TYPE_FACILITY_FILTER: {
    name: 'ownerType',
    enum: OwnerType,
    example: [OwnerType.INDIVIDUAL, OwnerType.ORGANIZATION],
    type: String,
    isArray: true,
  },
  FIRE_SAFETY_APPROVAL_STATUS_FACILITY_FILTER: {
    name: 'fireSafetyApprovalStatus',
    enum: FireSafetyApprovalStatus,
    example: [
      FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
      FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED,
    ],
    type: String,
    isArray: true,
  },
  APPENDIX_FACILITY_FILTER: {
    name: 'facilityAppendixList',
    enum: FacilityAppendix,
    example: [FacilityAppendix.APPENDIX_2_GROUP_1],
    description: 'Facility appendix',
    type: String,
    isArray: true,
  },
  FACILITY_INDUSTRY_FILTER: {
    name: 'industryId',
    example: ['19b6a5bc-7986-4652-a648-d1aa556c2cca'],
    description: 'Industry id list',
    type: String,
    isArray: true,
  },
};
