import type { Role } from '../../../shared/domain/enums';
import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityAppendix,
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
  @ApiProperty({ required: true })
  code: string;

  @ApiProperty({ required: false })
  isDbDeclared: boolean;

  @ApiProperty({ required: false })
  isTransmissionCommitted?: boolean;

  @ApiProperty({ required: false })
  hasInstalledTransmission?: boolean;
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

  @ApiProperty()
  ownerType: OwnerType;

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
  establishedYear: number;

  @ApiProperty()
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;

  @ApiProperty()
  facilityAppendixList: FacilityAppendix[];

  @ApiProperty()
  facilityScale: {
    numberOfFloors: number;
    totalArea: number;
    volume: number;
  };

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
      ownerType: entity.ownerType,
      pc07RecordCode: entity.pc07RecordCode,
      commandCenter: entity.commandCenter,
      streetName: entity.streetName,
      neighborhood: entity.neighborhood,
      ward: entity.ward,
      establishedYear: entity.establishedYear,
      fireSafetyApprovalStatus: entity.fireSafetyApprovalStatus,
      facilityAppendixList: entity.facilityAppendixList.map((fc) => fc.name),
      facilityScale: {
        numberOfFloors: entity.facilityScale?.numberOfFloors,
        totalArea: entity.facilityScale?.totalArea,
        volume: entity.facilityScale?.volume,
      },
      industry: {
        id: entity.industry?.id,
        name: entity.industry?.name,
      },
      field: {
        id: entity.industry?.field.id,
        name: entity.industry?.field.name,
      },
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
