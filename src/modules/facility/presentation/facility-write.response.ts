import { ApiProperty } from '@nestjs/swagger';
import {
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityAppendix,
} from '../../../shared/domain/enums';

import type { Facility } from '../application/facility-port';

import { CommandCenterDto } from './facility.response';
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
