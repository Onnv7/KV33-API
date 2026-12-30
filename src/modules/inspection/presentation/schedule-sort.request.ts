import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, isUUID, ValidateBy, ValidateIf } from 'class-validator';
import { scheduleSortFields, type ScheduleSort } from '../domain/schedule-sort';

export class ScheduleSortRequest implements ScheduleSort {
  @ApiPropertyOptional({
    type: String,
    description: `One of ${scheduleSortFields.join(', ')} or column:<uuid>`,
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @ValidateBy({
    name: 'isScheduleSortField',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        (scheduleSortFields.includes(value) ||
          (value.startsWith('column:') &&
            isUUID(value.slice('column:'.length)))),
      defaultMessage: () => 'sortBy must be a supported field or column:<uuid>',
    },
  })
  sortBy?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsIn(['asc', 'desc'])
  sortDir?: ScheduleSort['sortDir'];
}
