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
  fireSafetyApprovalStatus: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
  facilityAppendixList: [FacilityAppendix.APPENDIX_3],
  industryId: 'industry-1',
};

// Same options as main.ts.
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const parse = <T>(metatype: Type<T>, body: object): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype }) as Promise<T>;

describe('facility request validation', () => {
  it.each([CreateFacilityRequest, UpdateFacilityDto])(
    'accepts custom values and strips legacy fields from %p',
    async (
      metatype: Type<{ commandCenter?: object; customValues?: object }>,
    ) => {
      const customValues = { year: 2020, area: 10.5, declared: true };
      const body = await parse(metatype, {
        ...facility,
        customValues,
        establishedYear: 1990,
        numberOfFloors: 3,
        totalArea: 100,
        volume: 300,
        commandCenter: {
          ...commandCenter,
          isDbDeclared: true,
          isTransmissionCommitted: true,
          hasInstalledTransmission: true,
        },
      });
      expect(body.customValues).toEqual(customValues);
      expect(body.commandCenter).toEqual(commandCenter);
      for (const field of [
        'ownerType',
        'facilityAppendixList',
        'fireSafetyApprovalStatus',
        'establishedYear',
        'numberOfFloors',
        'totalArea',
        'volume',
      ]) {
        expect(body).not.toHaveProperty(field);
      }
    },
  );

  it.each([CreateFacilityRequest, UpdateFacilityDto])(
    'keeps the command center in %p',
    async (metatype: Type<{ commandCenter?: object }>) => {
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

  it.each([CreateFacilityRequest, UpdateFacilityDto])(
    'leaves built-in required and length checks to the current constraints in %p',
    async (metatype: Type<{ name: string }>) => {
      const body = { ...facility };
      for (const key of [
        'pc07RecordCode',
        'commandCenter',
        'streetName',
        'neighborhood',
        'ward',
        'industryId',
      ])
        delete body[key];
      await expect(parse(metatype, body)).resolves.toBeDefined();
      await expect(
        parse(metatype, {
          ...body,
          streetName: null,
          neighborhood: '',
          ward: ' ',
          commandCenter: { code: null },
        }),
      ).resolves.toBeDefined();
      for (const key of [
        'pc07RecordCode',
        'streetName',
        'neighborhood',
        'ward',
        'industryId',
      ]) {
        await expect(parse(metatype, { ...body, [key]: 1 })).rejects.toThrow();
      }
      await expect(
        parse(metatype, { ...body, commandCenter: { code: 1 } }),
      ).rejects.toThrow();
      await expect(parse(metatype, { ...body, name: '' })).rejects.toThrow();
    },
  );
});
