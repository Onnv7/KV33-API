import { HttpStatus } from '@nestjs/common';
import { ErrorData } from '../model/response-api.model';

export const ResponseMessage = {
  GET: 'Get successfully',
  UPDATE: 'Update successfully',
  DELETE: 'Delete successfully',
  CREATE: 'Create successfully',
};

export enum ErrorCode {
  NOT_FOUND = 1,
  SERVER_ERROR = 2,
  UNAUTHORIZED = 3,
  DELETE = 4,
  DATA_SEND_INVALID = 5,
  EXISTED = 6,
  FLOW_INCORRECT = 7,
  FORBIDDEN = 8,
}

export const ErrorMessage = {
  [ErrorCode.NOT_FOUND]: 'Not found',
  [ErrorCode.SERVER_ERROR]: 'Server error',
  [ErrorCode.UNAUTHORIZED]: 'Unauthorized',
  [ErrorCode.FORBIDDEN]: 'Forbidden',
  [ErrorCode.DELETE]: 'Cant delete this data',
  [ErrorCode.DATA_SEND_INVALID]: 'Data sent invalid',
  [ErrorCode.EXISTED]: 'Data is existed',
  [ErrorCode.FLOW_INCORRECT]: 'Incorrect flow',
};

export const HttpCodeMessage = {
  [ErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ErrorCode.SERVER_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
  [ErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.DELETE]: HttpStatus.BAD_REQUEST,
  [ErrorCode.DATA_SEND_INVALID]: HttpStatus.BAD_REQUEST,
  [ErrorCode.EXISTED]: HttpStatus.BAD_REQUEST,
  [ErrorCode.FLOW_INCORRECT]: HttpStatus.BAD_REQUEST,
  [ErrorCode.FORBIDDEN]: HttpStatus.FORBIDDEN,
};

export const ErrorResponseData = {
  INSPECTION_FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: 720,
    subErrorMessage: 'You cannot modify this inspection schedule.',
  },
  INSPECTION_REPORTED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 721,
    subErrorMessage: 'The inspection already has a report or penalty.',
  },
  INSPECTION_UNMANAGED: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: 722,
    subErrorMessage: 'You do not manage this facility.',
  },
  INSPECTION_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 6,
    subErrorMessage: 'Inspection schedule not found.',
  },
  INSPECTION_BATCH_CLOSED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 6,
    subErrorMessage: 'There is no open batch for inspection registration.',
  },
  INVALID_INSPECTION_DATE: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
    subErrorCode: ErrorCode.DATA_SEND_INVALID * 100 + 1,
    subErrorMessage: 'The inspection date must be today or later.',
  },
  INSPECTION_ALREADY_SCHEDULED: {
    errorCode: ErrorCode.EXISTED,
    errorMessage: ErrorMessage[ErrorCode.EXISTED],
    subErrorCode: ErrorCode.EXISTED * 100 + 2,
    subErrorMessage:
      'This account already has an inspection scheduled for this facility on that day.',
  },
  BATCH_NAME_EXISTED: {
    errorCode: ErrorCode.EXISTED,
    errorMessage: ErrorMessage[ErrorCode.EXISTED],
    subErrorCode: ErrorCode.EXISTED * 100 + 3,
    subErrorMessage: 'Batch name already exists',
  } as ErrorData,

  USERNAME_EXISTED: {
    errorCode: ErrorCode.EXISTED,
    errorMessage: ErrorMessage[ErrorCode.EXISTED],
    subErrorCode: ErrorCode.EXISTED * 100 + 1,
    subErrorMessage: 'Username already exists',
  } as ErrorData,

  USER_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 1,
    subErrorMessage: 'User not found',
  } as ErrorData,
  INDUSTRY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 2,
    subErrorMessage: 'Industry not found',
  } as ErrorData,

  BATCH_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 3,
    subErrorMessage: 'Batch not found',
  } as ErrorData,

  FACILITY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 4,
    subErrorMessage: 'Facility not found',
  } as ErrorData,

  APPENDIX_FACILITY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 4,
    subErrorMessage: 'Appendix facility not found',
  } as ErrorData,

  FIELD_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 5,
    subErrorMessage: 'Field not found',
  } as ErrorData,

  // FORBIDDEN
  FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
  },
  ACCOUNT_INACTIVE: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: ErrorCode.FORBIDDEN * 100 + 1,
    subErrorMessage: 'Account is inactive',
  } as ErrorData,

  // UNAUTHORIZED
  UNAUTHORIZED: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
  },

  CREDENTIAL_WRONG: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
    subErrorCode: ErrorCode.UNAUTHORIZED * 100 + 1,
    subErrorMessage: 'Credential is wrong',
  } as ErrorData,

  OWNER_PROFILE_NOT_FOUND: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
    subErrorCode: ErrorCode.UNAUTHORIZED * 100 + 2,
    subErrorMessage: 'Profile not found',
  } as ErrorData,

  // Data send invalid
  DATA_SEND_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
  },

  // incorrect flow
  BATCH_OPEN_EXISTED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 1,
    subErrorMessage: 'An open batch already exists',
  } as ErrorData,

  BATCH_HAS_FACILITIES: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 2,
    subErrorMessage: 'Batch has associated facilities',
  } as ErrorData,

  CANT_DELETE_FACILITY: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 3,
    subErrorMessage:
      'Cannot delete facility because it has associated records.',
  } as ErrorData,

  BATCH_CLOSED_CANNOT_UPDATE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 4,
    subErrorMessage: 'Closed batch cannot be updated',
  } as ErrorData,

  FACILITY_RECORD_CARRIED_OVER: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 8,
    subErrorMessage: 'The record continues in a later batch',
  } as ErrorData,

  FACILITY_RECORD_STATUS_FLOW: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 7,
    subErrorMessage: 'Only an active facility record can be ended',
  } as ErrorData,

  NO_PREVIOUS_BATCH: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 5,
    subErrorMessage: 'No previous batch exists',
  } as ErrorData,
  // =====================================
  // EXISTED
  // EMAIL_EXISTED: {
  //   errorCode: ErrorCode.EXISTED,
  //   errorMessage: ErrorMessage[ErrorCode.EXISTED],
  //   subErrorCode: ErrorCode.EXISTED * 100 + 1,
  //   subErrorMessage: 'Email already exists',
  // } as ErrorData,

  // // DATA_SEND_INVALID
  // DATA_SEND_INVALID: {
  //   errorCode: ErrorCode.DATA_SEND_INVALID,
  //   errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
  // },
  // // FLOW_INCORRECT
  // FLOW_INCORRECT: {
  //   errorCode: ErrorCode.FLOW_INCORRECT,
  //   errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
  // },
  // // SERVER_ERROR
  // SERVER_ERROR: {
  //   errorCode: ErrorCode.SERVER_ERROR,
  //   errorMessage: ErrorMessage[ErrorCode.SERVER_ERROR],
  // },
  // CLOUDINARY_ERROR: {
  //   errorCode: ErrorCode.SERVER_ERROR,
  //   errorMessage: ErrorMessage[ErrorCode.SERVER_ERROR],
  //   subErrorCode: 1501,
  //   subErrorMessage: 'Cloudinary service is error',
  // } as ErrorData,
  // // DELETE

  // DELETE: {
  //   errorCode: ErrorCode.DELETE,
  //   errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
  // },
  // CATEGORY_DELETE: {
  //   errorCode: ErrorCode.DELETE,
  //   errorMessage: ErrorMessage[ErrorCode.DELETE],
  //   subErrorCode: 1701,
  //   subErrorMessage: 'Cant delete this category',
  // } as ErrorData,

  // // NOT_FOUND
  // NOT_FOUND: {
  //   errorCode: ErrorCode.NOT_FOUND,
  //   errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
  // },

  // CATEGORY_NOT_FOUND: {
  //   errorCode: ErrorCode.NOT_FOUND,
  //   errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
  //   subErrorCode: 1402,
  //   subErrorMessage: 'Category not found',
  // } as ErrorData,

  // PRODUCT_NOT_FOUND: {
  //   errorCode: ErrorCode.NOT_FOUND,
  //   errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
  //   subErrorCode: 1403,
  //   subErrorMessage: 'Product not found',
  // } as ErrorData,

  // EMAIL_NOT_FOUND: {
  //   errorCode: ErrorCode.NOT_FOUND,
  //   errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
  //   subErrorCode: 1404,
  //   subErrorMessage: 'Email not found',
  // } as ErrorData,

  // ORDER_NOT_FOUND: {
  //   errorCode: ErrorCode.NOT_FOUND,
  //   errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
  //   subErrorCode: 1405,
  //   subErrorMessage: 'Order not found',
  // } as ErrorData,
};
