import type { Role } from '../../../shared/domain/enums';
import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  FacilityStatus,
} from '../../../shared/domain/enums';
import {
  adminUpdate,
  lastUpdateOf,
  fullName,
  type LastUpdate,
} from '../../../shared/domain/last-update';
import type { Facility } from '../application/facility-port';

export class CommandCenterDto {
  @ApiProperty({ type: String, nullable: true })
  code: string | null;
}
export class GetFacilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  facilityStatus: FacilityStatus;

  @ApiProperty()
  facilityRecordStatus: FacilityRecordStatus;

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

  @ApiProperty({ required: false }) lastUpdate?: LastUpdate;

  @ApiProperty()
  managementOfficer: string;

  @ApiProperty({ type: String, nullable: true })
  managementOfficerId: string | null;

  @ApiProperty()
  canDelete: boolean;

  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;

  static fromFacility(
    entity: Facility,
    batchId: string,
    role: Role | null,
  ): GetFacilityResponse {
    const managementHistory = entity.managementHistoryList?.find(
      (facilityBatch) => facilityBatch.batch?.id === batchId,
    );
    return {
      id: entity.id,
      name: entity.name,
      facilityStatus: entity.facilityStatus,
      facilityRecordStatus: managementHistory?.facilityRecordStatus,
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
      ...adminUpdate(role, lastUpdateOf(entity)),
      managementOfficer: fullName(managementHistory?.account) ?? '',
      managementOfficerId: managementHistory?.account?.id ?? null,
      canDelete: !!entity.canDelete,
      customValues: entity.customValues ?? null,
    };
  }
}

export class GetFacilityListResponse {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [GetFacilityResponse] })
  facilityList: GetFacilityResponse[];

  static fromFacilityList(
    entities: Facility[],
    batchId: string,
    role: Role | null,
  ) {
    return entities.map((entity) =>
      GetFacilityResponse.fromFacility(entity, batchId, role),
    );
  }
}

export class GetAllFacilityListResponse {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [GetFacilityResponse] })
  facilityList: GetFacilityResponse[];

  static fromFacilityList(
    entities: Facility[],
    batchId: string,
    role: Role | null,
  ) {
    return entities.map((entity) =>
      GetFacilityResponse.fromFacility(entity, batchId, role),
    );
  }
}
