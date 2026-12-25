import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityAppendix,
  FacilityStatus,
} from '../../../common/constant/enum.constant';
import {
  adminUpdate,
  lastUpdateOf,
  fullName,
  type LastUpdate,
} from '../../../common/model/last-update';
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

  static fromFacility(
    entity: Facility,
    batchId: string,
    roles: string[],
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
      ...adminUpdate(roles, lastUpdateOf(entity)),
      managementOfficer: fullName(managementHistory?.account) ?? '',
      managementOfficerId: managementHistory?.account?.id ?? null,
      canDelete: !!entity.canDelete,
    };
  }
}

export class CreateFacilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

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

  static fromFacility(entity: Facility): CreateFacilityResponse {
    return {
      id: entity.id,
      name: entity.name,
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
    };
  }
}

export class UpdateFacilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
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
  static fromFacility(entity: Facility): UpdateFacilityResponse {
    return {
      id: entity.id,
      name: entity.name,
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
    roles: string[],
  ) {
    return entities.map((entity) =>
      GetFacilityResponse.fromFacility(entity, batchId, roles),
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
    roles: string[],
  ) {
    return entities.map((entity) =>
      GetFacilityResponse.fromFacility(entity, batchId, roles),
    );
  }
}

export class GetFacilityStatisticsResponse {
  @ApiProperty()
  totalFacilities: {
    total: number;
    active: number;
    new: number;
    ended: number;
  };

  @ApiProperty()
  facilityAppendixStatistics: {
    appendix2Group1: number;
    appendix2Group2: number;
    appendix3: number;
    appendix4: number;
  };

  @ApiProperty()
  fireSafetyApprovalStatistics: {
    notSubjectToApproval: number;
    approvedAndAccepted: number;
    approvedNotAccepted: number;
    notApprovedNotAccepted: number;
  };

  @ApiProperty()
  ownerTypeStatistics: {
    individual: number;
    organization: number;
  };
}

export class GetMyFacilityStatisticsResponse {
  @ApiProperty()
  totalFacilities: {
    total: number;
    active: number;
    new: number;
    ended: number;
  };

  @ApiProperty()
  facilityAppendixStatistics: {
    appendix2Group1: number;
    appendix2Group2: number;
    appendix3: number;
    appendix4: number;
  };

  @ApiProperty()
  fireSafetyApprovalStatistics: {
    notSubjectToApproval: number;
    approvedAndAccepted: number;
    approvedNotAccepted: number;
    notApprovedNotAccepted: number;
  };

  @ApiProperty()
  ownerTypeStatistics: {
    individual: number;
    organization: number;
  };
}
