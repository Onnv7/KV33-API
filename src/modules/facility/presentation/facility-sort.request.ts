import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, isUUID, ValidateBy, ValidateIf } from 'class-validator';
import { facilitySortFields, type FacilitySort } from '../domain/facility-sort';

const sortFields = new Set<string>(facilitySortFields);

export class FacilitySortQuery implements FacilitySort {
  @ApiPropertyOptional({
    type: String,
    description: `One of ${facilitySortFields.join(', ')} or column:<uuid>`,
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @ValidateBy({
    name: 'isFacilitySortField',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        (sortFields.has(value) ||
          (value.startsWith('column:') &&
            isUUID(value.slice('column:'.length)))),
      defaultMessage: () => 'sortBy must be a supported field or column:<uuid>',
    },
  })
  sortBy?: FacilitySort['sortBy'];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsIn(['asc', 'desc'])
  sortDir?: FacilitySort['sortDir'];
}
