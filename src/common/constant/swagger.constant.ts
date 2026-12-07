import { GetProfileResponseData } from '../../module/profile/payload/profile.response';
import { LoginAccountResponseData } from '../../module/auth/payload/auth.response';
import { ChangePasswordDto } from '../../module/auth/payload/auth.request';
import {
  GetAllAccountsResponseData,
  GetAccountByIdResponseData,
} from '../../module/account/payload/account.response';
import {
  CreateBatchResponse,
  GetAllBatchesResponse,
  UpdateBatchResponse,
} from '../../module/batch/payload/response.payload';
import { HttpStatusCode } from './http.constant';
import {
  GetAllFacilityListResponse,
  GetFacilityListResponse,
  GetFacilityStatisticsResponse,
  GetMyFacilityStatisticsResponse,
} from '../../module/facility/payload/facility.response';
import {
  GetFieldStatisticResponse,
  GetIndustryListResponse,
} from '../../module/industry/payload/response.payload';
import {
  FacilityAppendix,
  FacilityRecordStatus,
  FacilityStatus,
  FireSafetyApprovalStatus,
  InspectionScheduleStatus,
  InspectionType,
  OwnerType,
} from './enum.constant';
import { response } from 'express';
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
    summary: 'Change password for an account',
    status: HttpStatusCode.OK,
  },
  RESET_PASSWORD: {
    summary: 'Reset account password',
    status: HttpStatusCode.OK,
  },
  REFRESH_TOKEN: {
    summary: 'Refresh access token using refresh token',
    status: HttpStatusCode.OK,
    dataType: LoginAccountResponseData,
  },
};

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
  UPDATE_ACCOUNT_STATUS: {
    summary: 'Update account status',
    status: HttpStatusCode.OK,
  },
};

const FACILITY = {
  CREATE_FACILITY: {
    summary: 'Create a new facility',
    status: HttpStatusCode.OK,
  },
  CREATE_FACILITY_LIST: {
    summary: 'Create facility list',
    status: HttpStatusCode.OK,
  },
  GET_FACILITY_BY_ID: {
    summary: 'Get facility by ID',
    status: HttpStatusCode.OK,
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

const BATCH = {
  CREATE_BATCH: {
    dataType: CreateBatchResponse,
    summary: 'Create a new batch',
    status: HttpStatusCode.OK,
  },
  GET_ALL_BATCHES: {
    dataType: GetAllBatchesResponse,
    summary: 'Get all batches',
    status: HttpStatusCode.OK,
  },
  DELETE_BATCH: {
    summary: 'Delete a batch by ID',
    status: HttpStatusCode.NO_CONTENT,
  },
  UPDATE_BATCH: {
    dataType: UpdateBatchResponse,
    summary: 'Update a batch by ID',
    status: HttpStatusCode.OK,
  },
};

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
    dataType: [GetIndustryListResponse],
    summary: 'Get inspection schedule list',
    status: HttpStatusCode.OK,
  },
  DELETE_INSPECTION_LIST: {
    summary: 'Delete inspection list',
    status: HttpStatusCode.OK,
  },
};

export const SwaggerSummary = {
  PROFILE,
  AUTH,
  ACCOUNT,
  FACILITY,
  BATCH,
  INDUSTRY,
  INSPECTION,
};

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
  ID: {
    example: '19b6a5bc-7986-4652-a648-d1aa556c2cca',
    name: 'id',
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

export const SwaggerConstant = {
  ACCOUNT_ID: {
    name: 'accountId',
    required: true,
    description: 'Account ID',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
  PROFILE_ID: {
    example: 'bdab203e-f28e-40e9-9fd9-cb9e7c7b462f',
    name: 'profileId',
    required: true,
    description: 'Profile ID',
  },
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
  PAGING: [
    { name: 'page', required: true, example: 1 },
    { name: 'pageSize', required: true, example: 10 },
  ],
  BATCH_ID: {
    required: true,
    name: 'batchId',
    example: 'b9eeed1c-ae6c-4d65-a074-2fcea345ff0a',
  },
  ACCOUNT_ID_OPTIONAL: {
    name: 'accountId',
    description: 'Account ID',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
  ACCOUNT_ID: {
    require: true,
    name: 'accountId',
    example: 'c596eb27-8d96-4557-b827-38240640bd42',
  },
  FIELD_ID: {
    name: 'fieldId',
    example: 'LV01',
  },
  KEY: {
    name: 'key',
    example: 'key-search',
  },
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
    enum: InspectionScheduleStatus,
    example: [InspectionScheduleStatus.DUE_TODAY],
    description: 'Inspection status',
    type: String,
    isArray: true,
  },
};
