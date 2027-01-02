export enum ErrorCode {
  NOT_FOUND = 1,
  SERVER_ERROR = 2,
  UNAUTHORIZED = 3,
  DELETE = 4,
  DATA_SEND_INVALID = 5,
  EXISTED = 6,
  FLOW_INCORRECT = 7,
  FORBIDDEN = 8,
  GONE = 9,
}

const ErrorMessage = {
  [ErrorCode.NOT_FOUND]: 'Not found',
  [ErrorCode.SERVER_ERROR]: 'Server error',
  [ErrorCode.UNAUTHORIZED]: 'Unauthorized',
  [ErrorCode.FORBIDDEN]: 'Forbidden',
  [ErrorCode.DELETE]: 'Cant delete this data',
  [ErrorCode.DATA_SEND_INVALID]: 'Data sent invalid',
  [ErrorCode.EXISTED]: 'Data is existed',
  [ErrorCode.FLOW_INCORRECT]: 'Incorrect flow',
  [ErrorCode.GONE]: 'Gone',
};

export const ErrorResponseData = {
  MUST_CHANGE_PASSWORD: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: 'Vui lòng đổi mật khẩu trước khi tiếp tục.',
    subErrorCode: 804,
    subErrorMessage: 'Vui lòng đổi mật khẩu trước khi tiếp tục.',
  },
  FACILITY_TRANSFER_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: 'Thông tin điều chuyển cơ sở không hợp lệ.',
    subErrorCode: 810,
    subErrorMessage:
      'Cơ sở phải thuộc đợt đang mở và cán bộ nhận phải là cán bộ kiểm tra khác đang hoạt động.',
  },
  FACILITY_TRANSFER_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: 'Không tìm thấy yêu cầu điều chuyển.',
    subErrorCode: 811,
    subErrorMessage: 'Không tìm thấy yêu cầu điều chuyển.',
  },
  FACILITY_TRANSFER_FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: 'Bạn không có quyền với yêu cầu điều chuyển này.',
    subErrorCode: 812,
    subErrorMessage:
      'Chỉ chuyển được cơ sở mình quản lý; chỉ cán bộ nhận hoặc quản trị viên được duyệt.',
  },
  FACILITY_TRANSFER_CONFLICT: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: 'Yêu cầu điều chuyển không còn hợp lệ.',
    subErrorCode: 813,
    subErrorMessage:
      'Yêu cầu đã được xử lý, cơ sở đã đổi người quản lý, đang có yêu cầu khác hoặc không còn đợt đang mở.',
  },
  FACILITY_SHARE_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: 'Thông tin chia sẻ cơ sở không hợp lệ.',
    subErrorCode: 790,
    subErrorMessage: 'Thông tin chia sẻ cơ sở không hợp lệ.',
  },
  FACILITY_SHARE_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: 'Link chia sẻ không tồn tại hoặc đã bị hủy.',
    subErrorCode: 791,
    subErrorMessage: 'Link chia sẻ không tồn tại hoặc đã bị hủy.',
  },
  FACILITY_SHARE_EXPIRED: {
    errorCode: ErrorCode.GONE,
    errorMessage: 'Link chia sẻ đã hết hạn.',
    subErrorCode: 792,
    subErrorMessage: 'Link chia sẻ đã hết hạn.',
  },
  FACILITY_PLAN_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: 'Dữ liệu sơ đồ mặt bằng không hợp lệ.',
    subErrorCode: 780,
    subErrorMessage: 'Dữ liệu sơ đồ mặt bằng không hợp lệ.',
  },
  FACILITY_PLAN_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: 'Không tìm thấy ảnh sơ đồ mặt bằng.',
    subErrorCode: 781,
    subErrorMessage: 'Không tìm thấy ảnh sơ đồ mặt bằng.',
  },
  NOTIFY_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 770,
    subErrorMessage: 'Thông tin bot thông báo không hợp lệ.',
  },
  NOTIFY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    subErrorCode: 771,
    subErrorMessage: 'Không tìm thấy dữ liệu bot thông báo.',
  },
  NOTIFY_CONFLICT: {
    errorCode: ErrorCode.EXISTED,
    subErrorCode: 772,
    subErrorMessage: 'Dữ liệu bot thông báo đã tồn tại.',
  },
  NOTIFY_PROVIDER: {
    errorCode: ErrorCode.SERVER_ERROR,
    subErrorCode: 773,
    subErrorMessage: 'Không thể hoàn thành yêu cầu với Zalo.',
  },
  DAILY_WORD_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 760,
    subErrorMessage: 'Thông tin báo cáo Word không hợp lệ.',
  },
  DAILY_WORD_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    subErrorCode: 761,
    subErrorMessage: 'Không tìm thấy tệp báo cáo Word.',
  },
  INSPECTION_DOCS_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 800,
    subErrorMessage: 'Thông tin hồ sơ đăng ký kiểm tra không hợp lệ.',
  },
  INSPECTION_DOCS_FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    subErrorCode: 800,
    subErrorMessage:
      'Có lịch kiểm tra không tồn tại hoặc bạn không có quyền tạo hồ sơ.',
  },
  TABLE_COLUMN_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    subErrorCode: 740,
    subErrorMessage: 'Không tìm thấy cột.',
  },
  TABLE_COLUMN_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 741,
    subErrorMessage: 'Thông tin cột không hợp lệ.',
  },
  TABLE_COLUMN_DUPLICATE: {
    errorCode: ErrorCode.EXISTED,
    subErrorCode: 742,
    subErrorMessage: 'Tên cột hoặc tên lựa chọn đã tồn tại.',
  },
  TABLE_COLUMN_IN_USE: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 743,
    subErrorMessage: 'Cột hoặc lựa chọn đang được sử dụng.',
  },
  TABLE_COLUMN_BUILTIN: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 744,
    subErrorMessage: 'Thao tác này không áp dụng cho cột mặc định.',
  },
  TABLE_COLUMN_INVALID_VALUE: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 745,
    subErrorMessage: 'Giá trị cột không hợp lệ.',
  },
  TABLE_COLUMN_REQUIRED_VALUE: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 746,
    subErrorMessage: 'Vui lòng nhập giá trị bắt buộc.',
  },
  TABLE_COLUMN_DUPLICATE_VALUE: {
    errorCode: ErrorCode.EXISTED,
    subErrorCode: 747,
    subErrorMessage: 'Giá trị này đã có ở dòng khác.',
  },
  TABLE_COLUMN_ROWS_DUPLICATED: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 748,
    subErrorMessage: 'Cột đang có giá trị trùng nhau.',
  },
  TABLE_COLUMN_ROWS_OUT_OF_RANGE: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 749,
    subErrorMessage: 'Cột đang có dữ liệu nằm ngoài giới hạn.',
  },
  CATALOG_NAME_DUPLICATED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 735,
    subErrorMessage: 'The catalog already has this name.',
  },
  CATALOG_ITEM_IN_USE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 736,
    subErrorMessage: 'The catalog item is in use.',
  },
  INDUSTRY_LIST_DUPLICATED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 750,
    subErrorMessage: 'Mã hoặc tên đã tồn tại.',
  },
  INDUSTRY_LIST_IN_USE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 751,
    subErrorMessage: 'Đang có dữ liệu, chỉ có thể ẩn.',
  },
  INSPECTION_TYPE_UNAVAILABLE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 737,
    subErrorMessage: 'The inspection type is hidden or missing.',
  },
  PENALTY_NOT_REPORTED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 738,
    subErrorMessage: 'Cần báo cáo kiểm tra trước khi ghi nhận xử phạt.',
  },
  PENALTY_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
    subErrorCode: 739,
    subErrorMessage: 'Thông tin xử phạt không hợp lệ.',
  },
  REPORT_FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: 730,
    subErrorMessage: 'You cannot report this inspection.',
  },
  REPORT_LOCKED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 731,
    subErrorMessage: 'Reporting is locked.',
  },
  REPORT_NOT_DUE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 732,
    subErrorMessage: 'The inspection day has not come yet.',
  },
  REPORT_HAS_RESULT: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 733,
    subErrorMessage: 'The inspection already has a result.',
  },
  REPORT_HAS_PENALTY: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: 734,
    subErrorMessage: 'The report has a penalty.',
  },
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

  USERNAME_EXISTED: {
    errorCode: ErrorCode.EXISTED,
    errorMessage: ErrorMessage[ErrorCode.EXISTED],
    subErrorCode: ErrorCode.EXISTED * 100 + 1,
    subErrorMessage: 'Username already exists',
  },

  USER_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 1,
    subErrorMessage: 'User not found',
  },
  INDUSTRY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 2,
    subErrorMessage: 'Industry not found',
  },

  BATCH_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 3,
    subErrorMessage: 'Batch not found',
  },

  FACILITY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 4,
    subErrorMessage: 'Facility not found',
  },

  APPENDIX_FACILITY_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 4,
    subErrorMessage: 'Appendix facility not found',
  },

  FIELD_NOT_FOUND: {
    errorCode: ErrorCode.NOT_FOUND,
    errorMessage: ErrorMessage[ErrorCode.NOT_FOUND],
    subErrorCode: ErrorCode.NOT_FOUND * 100 + 5,
    subErrorMessage: 'Field not found',
  },

  FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
  },
  ACCOUNT_INACTIVE: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: ErrorCode.FORBIDDEN * 100 + 1,
    subErrorMessage: 'Account is inactive',
  },
  ADMIN_SELF_CHANGE_FORBIDDEN: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: ErrorCode.FORBIDDEN * 100 + 2,
    subErrorMessage:
      'You cannot lock your own administrator account or change its role.',
  },
  PRIMARY_ADMIN_PROTECTED: {
    errorCode: ErrorCode.FORBIDDEN,
    errorMessage: ErrorMessage[ErrorCode.FORBIDDEN],
    subErrorCode: ErrorCode.FORBIDDEN * 100 + 3,
    subErrorMessage:
      'The primary administrator cannot be locked or reassigned, and only they can reset their password.',
  },
  LAST_ACTIVE_ADMIN_REQUIRED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 9,
    subErrorMessage: 'At least one active administrator must remain.',
  },

  UNAUTHORIZED: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
  },

  CREDENTIAL_WRONG: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
    subErrorCode: ErrorCode.UNAUTHORIZED * 100 + 1,
    subErrorMessage: 'Credential is wrong',
  },

  OWNER_PROFILE_NOT_FOUND: {
    errorCode: ErrorCode.UNAUTHORIZED,
    errorMessage: ErrorMessage[ErrorCode.UNAUTHORIZED],
    subErrorCode: ErrorCode.UNAUTHORIZED * 100 + 2,
    subErrorMessage: 'Profile not found',
  },

  DATA_SEND_INVALID: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
  },
  NEW_PASSWORD_UNCHANGED: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
    subErrorCode: ErrorCode.DATA_SEND_INVALID * 100 + 2,
    subErrorMessage: 'The new password must differ from the old password.',
  },

  OLD_PASSWORD_WRONG: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    errorMessage: ErrorMessage[ErrorCode.DATA_SEND_INVALID],
    subErrorCode: ErrorCode.DATA_SEND_INVALID * 100 + 3,
    subErrorMessage: 'The current password is wrong.',
  },

  BATCH_OPEN_EXISTED: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 1,
    subErrorMessage: 'An open batch already exists',
  },

  BATCH_HAS_FACILITIES: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 2,
    subErrorMessage: 'Batch has associated facilities',
  },

  CANT_DELETE_FACILITY: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 3,
    subErrorMessage:
      'Cannot delete facility because it has associated records.',
  },

  BATCH_CLOSED_CANNOT_UPDATE: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 4,
    subErrorMessage: 'Closed batch cannot be updated',
  },

  FACILITY_RECORD_CARRIED_OVER: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 8,
    subErrorMessage: 'The record continues in a later batch',
  },

  FACILITY_RECORD_STATUS_FLOW: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 7,
    subErrorMessage: 'Only an active facility record can be ended',
  },

  NO_PREVIOUS_BATCH: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    errorMessage: ErrorMessage[ErrorCode.FLOW_INCORRECT],
    subErrorCode: ErrorCode.FLOW_INCORRECT * 100 + 5,
    subErrorMessage: 'No previous batch exists',
  },
};
