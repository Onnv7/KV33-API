import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../../domain/errors';
export { ErrorCode, ErrorResponseData } from '../../domain/errors';
export const ResponseMessage = {
  GET: 'Get successfully',
  UPDATE: 'Update successfully',
  DELETE: 'Delete successfully',
  CREATE: 'Create successfully',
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
  [ErrorCode.GONE]: HttpStatus.GONE,
};
