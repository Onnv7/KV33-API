import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityClassification,
  BatchStatus,
  FacilityStatus,
} from '../../../common/constant/enum.constant';
import { FacilityEntity } from '../../../entity/facility.entity';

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

  @ApiProperty()
  commandCenterCode: string;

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
  facilityClassifications: FacilityClassification[];

  @ApiProperty()
  subjectToInsurance: boolean;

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
    const managementHistory = entity.managementHistories?.find(
      (facilityBatch) => facilityBatch.batch?.id === batchId,
    );
    return {
      id: entity.id,
      name: entity.name,
      facilityStatus: entity.facilityStatus,
      facilityRecordStatus: managementHistory?.facilityRecordStatus,
      ownerType: entity.ownerType,
      pc07RecordCode: entity.pc07RecordCode,
      commandCenterCode: entity.commandCenterCode,
      streetName: entity.streetName,
      neighborhood: entity.neighborhood,
      ward: entity.ward,
      establishedYear: entity.establishedYear,
      fireSafetyApprovalStatus: entity.fireSafetyApprovalStatus,
      facilityClassifications: entity.facilityClassifications.map(
        (fc) => fc.name,
      ),
      subjectToInsurance: entity.subjectToInsurance,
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
        entity.managementHistories.length > 1 &&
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
  @ApiProperty()
  commandCenterCode: string;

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
  facilityClassifications: FacilityClassification[];

  @ApiProperty()
  subjectToInsurance: boolean;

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
      commandCenterCode: entity.commandCenterCode,
      streetName: entity.streetName,
      neighborhood: entity.neighborhood,
      ward: entity.ward,
      establishedYear: entity.establishedYear,
      fireSafetyApprovalStatus: entity.fireSafetyApprovalStatus,
      facilityClassifications: entity.facilityClassifications.map(
        (fc) => fc.name,
      ),
      subjectToInsurance: entity.subjectToInsurance,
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
  @ApiProperty()
  commandCenterCode: string;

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
  facilityClassifications: FacilityClassification[];

  @ApiProperty()
  subjectToInsurance: boolean;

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
      commandCenterCode: entity.commandCenterCode,
      streetName: entity.streetName,
      neighborhood: entity.neighborhood,
      ward: entity.ward,
      establishedYear: entity.establishedYear,
      fireSafetyApprovalStatus: entity.fireSafetyApprovalStatus,
      facilityClassifications: entity.facilityClassifications.map(
        (fc) => fc.name,
      ),
      subjectToInsurance: entity.subjectToInsurance,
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
  facilityClassificationStatistics: {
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
  insuranceStatistics: {
    subjectToInsurance: number;
    notSubjectToInsurance: number;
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
  facilityClassificationStatistics: {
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
  insuranceStatistics: {
    subjectToInsurance: number;
    notSubjectToInsurance: number;
  };

  @ApiProperty()
  ownerTypeStatistics: {
    individual: number;
    organization: number;
  };
}
