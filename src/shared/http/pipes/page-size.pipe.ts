import { PipeTransform } from '@nestjs/common';
import { AppError } from '../response.model';
import { ErrorResponseData } from '../constants/response.constant';

export class PageSizeIntPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const val = parseInt(value, 10);
    if (isNaN(val)) {
      throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
    }
    return val;
  }
}
