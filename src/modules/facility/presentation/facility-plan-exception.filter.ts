import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { FacilityError, facilityErrorData } from '../domain/facility-error';
import { FacilityPlanError } from '../domain/facility-plan';

const accessMessages = {
  'facility-not-found': 'Không tìm thấy cơ sở trong đợt quản lý.',
  forbidden: 'Bạn không có quyền cập nhật cơ sở này.',
  'batch-closed': 'Đợt quản lý đã đóng.',
};

@Catch(
  FacilityError,
  FacilityPlanError,
  BadRequestException,
  PayloadTooLargeException,
)
export class FacilityPlanExceptionFilter implements ExceptionFilter {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(
    error:
      | FacilityError
      | FacilityPlanError
      | BadRequestException
      | PayloadTooLargeException,
    host: ArgumentsHost,
  ) {
    if (error instanceof FacilityError) {
      const reason = error.reason;
      this.filter.catch(
        new AppError({
          ...facilityErrorData[reason],
          subErrorMessage:
            reason in accessMessages
              ? accessMessages[reason as keyof typeof accessMessages]
              : 'Không thể truy cập cơ sở.',
        }),
        host,
      );
      return;
    }
    const data =
      error instanceof FacilityPlanError && error.reason === 'not-found'
        ? ErrorResponseData.FACILITY_PLAN_NOT_FOUND
        : ErrorResponseData.FACILITY_PLAN_INVALID;
    const message =
      error instanceof FacilityPlanError
        ? error.message
        : 'Dữ liệu tải lên không hợp lệ hoặc vượt quá giới hạn cho phép.';
    this.filter.catch(
      new AppError({ ...data, subErrorMessage: message }),
      host,
    );
  }
}
