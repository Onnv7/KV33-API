import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityAppendix,
  BatchStatus,
  FacilityStatus,
} from '../../../common/constant/enum.constant';
import { FacilityEntity } from '../../../entity/facility.entity';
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

  @ApiProperty()
  editedBy: string;

  @ApiProperty()
  managementOfficer: string;

  @ApiProperty()
  canDelete: boolean;

  static fromFacilityEntity(
    entity: FacilityEntity,
    batchId: string,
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
      editedBy:
        entity.editedBy.profile.firstName +
        ' ' +
        entity.editedBy.profile.lastName,
      managementOfficer:
        managementHistory.account.profile.firstName +
        ' ' +
        managementHistory.account.profile.lastName,
      canDelete:
        (entity.managementHistoryList.length === 1 ||
          entity.penaltyList?.length > 0 ||
          entity.inspectionList?.length > 0) &&
        managementHistory.batch.status === BatchStatus.OPEN,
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

  static fromFacilityEntity(entity: FacilityEntity): CreateFacilityResponse {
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
  static fromFacilityEntity(entity: FacilityEntity): UpdateFacilityResponse {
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

  static fromFacilityEntityList(entities: FacilityEntity[], batchId: string) {
    console.log(
      '🚀 ~ GetFacilityListResponse ~ fromFacilityEntityList ~ entities:',
      entities,
    );
    return entities.map((entity) =>
      GetFacilityResponse.fromFacilityEntity(entity, batchId),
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

  static fromFacilityEntityList(entities: FacilityEntity[], batchId: string) {
    return entities.map((entity) =>
      GetFacilityResponse.fromFacilityEntity(entity, batchId),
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
