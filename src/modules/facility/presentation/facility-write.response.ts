import { ApiProperty } from '@nestjs/swagger';

import type { Facility } from '../application/facility-port';

import { CommandCenterDto } from './facility.response';
export class CreateFacilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  pc07RecordCode: string;

  @ApiProperty({ type: () => CommandCenterDto, required: true })
  commandCenter: CommandCenterDto;

  @ApiProperty()
  streetName: string;

  @ApiProperty()
  neighborhood: string;

  @ApiProperty()
  ward: string;

  @ApiProperty()
  industry: {
    id: string;
    name: string;
  };

  @ApiProperty()
  field: {
    id: string;
    name: string;
  };

  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;

  static fromFacility(entity: Facility): CreateFacilityResponse {
    return {
      id: entity.id,
      customValues: entity.customValues ?? null,
      name: entity.name,
      pc07RecordCode: entity.pc07RecordCode,
      commandCenter: { code: entity.commandCenter?.code ?? null },
      streetName: entity.streetName,
      neighborhood: entity.neighborhood,
      ward: entity.ward,
      industry: {
        id: entity.industry?.id,
        name: entity.industry?.name,
      },
      field: {
        id: entity.industry?.field.id,
        name: entity.industry?.field.name,
      },
    };
  }
}
