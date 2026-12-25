import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { ProfileError, type ProfileFailure } from '../application/profile-port';

const errorResponses: Record<ProfileFailure, ErrorData> = {
  missing: ErrorResponseData.OWNER_PROFILE_NOT_FOUND,
  forbidden: ErrorResponseData.FORBIDDEN,
  unauthorized: ErrorResponseData.UNAUTHORIZED,
};

@Catch(ProfileError)
export class ProfileExceptionFilter implements ExceptionFilter<ProfileError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: ProfileError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
