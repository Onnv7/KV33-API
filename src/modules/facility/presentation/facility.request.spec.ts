import { UpdateFacilityDto } from './facility-update.request';
import 'reflect-metadata';
import { ValidationPipe, type Type } from '@nestjs/common';
import {
  FacilityAppendix,
  FacilityRecordStatus,
  FacilityStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../shared/domain/enums';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
} from './facility.request';

const commandCenter = {
  code: '7925006271043',
  isDbDeclared: true,
  isTransmissionCommitted: false,
  hasInstalledTransmission: true,
};
const facility = {
  name: 'Cơ sở A',
  facilityStatus: FacilityStatus.ACTIVE,
  facilityRecordStatus: FacilityRecordStatus.NEW,
  ownerType: OwnerType.INDIVIDUAL,
  pc07RecordCode: 'PC07-1',
  commandCenter,
  batchId: 'batch-1',
  streetName: 'Đường 1',
  neighborhood: 'Khu phố 1',
  ward: 'Phường 1',
  establishedYear: 2020,
  fireSafetyApprovalStatus: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
  facilityAppendixList: [FacilityAppendix.APPENDIX_3],
  numberOfFloors: 1,
  totalArea: 100,
  volume: 300,
  industryId: 'industry-1',
};

// Same options as main.ts.
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const parse = <T>(metatype: Type<T>, body: object): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype }) as Promise<T>;

describe('facility request validation', () => {
  it.each([CreateFacilityRequest, UpdateFacilityDto])(
    'keeps the command center in %p',
    async (metatype: Type<{ commandCenter: object }>) => {
      const body = await parse(metatype, facility);
      expect(body.commandCenter).toEqual(commandCenter);
    },
  );

  it('keeps the command center of every facility in a list', async () => {
    const body = await parse(CreateFacilityListRequest, {
      batchId: 'batch-1',
      facilityList: [facility],
    });
    expect(body.facilityList[0].commandCenter).toEqual(commandCenter);
  });
});
