import { PipeTransform } from '@nestjs/common';
import { AppError } from '../model/response-api.model';
import { ErrorResponseData } from '../constant/response.constant';

export class PageSizeIntPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const val = parseInt(value, 10);
    if (isNaN(val)) {
      throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
    }
    return val;
  }
}
