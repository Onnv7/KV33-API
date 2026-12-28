import { ApiProperty } from '@nestjs/swagger';

import type { Facility } from '../application/facility-port';

import { CommandCenterDto } from './facility.response';

class FacilityBatchUpdateFailure {
  @ApiProperty()
  facilityId: string;

  @ApiProperty()
  message: string;
}

export class BatchUpdateFacilityResponse {
  @ApiProperty({ type: [String] })
  saved: string[];

  @ApiProperty({ type: [FacilityBatchUpdateFailure] })
  failed: FacilityBatchUpdateFailure[];
}

export class CreateFacilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  pc07RecordCode: string | null;

  @ApiProperty({ type: () => CommandCenterDto, required: true })
  commandCenter: CommandCenterDto;

  @ApiProperty({ type: String, nullable: true })
  streetName: string | null;

  @ApiProperty({ type: String, nullable: true })
  neighborhood: string | null;

  @ApiProperty({ type: String, nullable: true })
  ward: string | null;

  @ApiProperty({ nullable: true })
  industry: {
    id: string;
    name: string;
  } | null;

  @ApiProperty({ nullable: true })
  field: {
    id: string;
    name: string;
  } | null;

  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;

  static fromFacility(entity: Facility): CreateFacilityResponse {
    return {
      id: entity.id,
      customValues: entity.customValues ?? null,
      name: entity.name,
      pc07RecordCode: entity.pc07RecordCode ?? null,
      commandCenter: { code: entity.commandCenter?.code ?? null },
      streetName: entity.streetName ?? null,
      neighborhood: entity.neighborhood ?? null,
      ward: entity.ward ?? null,
      industry: entity.industry
        ? { id: entity.industry.id, name: entity.industry.name }
        : null,
      field: entity.industry?.field
        ? { id: entity.industry.field.id, name: entity.industry.field.name }
        : null,
    };
  }
}
