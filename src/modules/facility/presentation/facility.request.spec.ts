import {
  BatchUpdateFacilityDto,
  UpdateFacilityDto,
} from './facility-update.request';
import 'reflect-metadata';
import { ValidationPipe, type Type } from '@nestjs/common';
import {
  FacilityAppendix,
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../shared/domain/enums';
import {
  FacilityFilterQuery,
  PageSizeQuery,
} from '../../../shared/http/dto/query.dto';
import { FacilitySortQuery } from './facility-sort.request';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
} from './facility.request';

const commandCenter = {
  code: '7925006271043',
};
const facility = {
  name: 'Cơ sở A',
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

describe('facility list sort query validation', () => {
  const parseSort = (query: object) =>
    pipe.transform(query, { type: 'query', metatype: FacilitySortQuery });

  it('accepts an omitted sort', async () => {
    await expect(parseSort({})).resolves.toMatchObject({});
  });

  it.each([
    'name',
    'pc07RecordCode',
    'commandCenterCode',
    'ward',
    'streetName',
    'neighborhood',
    'managementOfficer',
    'status',
    'field',
    'industry',
    'createdAt',
    'column:553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9',
  ])('accepts sortable key %s and a supported direction', async (sortBy) => {
    await expect(parseSort({ sortBy, sortDir: 'asc' })).resolves.toMatchObject({
      sortBy,
      sortDir: 'asc',
    });
    await expect(parseSort({ sortBy, sortDir: 'desc' })).resolves.toMatchObject(
      {
        sortBy,
        sortDir: 'desc',
      },
    );
  });

  it.each([
    { sortBy: 'id' },
    { sortBy: 'constructor' },
    { sortBy: 'facility.name' },
    { sortBy: 'column:not-a-uuid' },
    { sortBy: 'column:553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9.extra' },
    { sortBy: ['name', 'ward'] },
    { sortBy: null },
    { sortBy: '' },
    { sortDir: 'DESC' },
    { sortDir: ['asc', 'desc'] },
    { sortDir: null },
    { sortDir: '' },
  ])('rejects invalid sort input %j with a validation error', async (query) => {
    await expect(parseSort(query)).rejects.toMatchObject({ status: 400 });
  });
});

describe('facility list ward and officer filter validation', () => {
  const parseFilter = (query: object) =>
    pipe.transform(query, { type: 'query', metatype: FacilityFilterQuery });

  it.each(['ward', 'officer'])(
    'wraps a single %s value and keeps repeated values',
    async (key) => {
      await expect(parseFilter({ [key]: 'none' })).resolves.toMatchObject({
        [key]: ['none'],
      });
      await expect(
        parseFilter({ [key]: ['value-1', 'none'] }),
      ).resolves.toMatchObject({ [key]: ['value-1', 'none'] });
    },
  );

  it.each(['ward', 'officer'])('rejects non-string %s values', async (key) => {
    await expect(parseFilter({ [key]: [{}] })).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe('facility batch update request validation', () => {
  const item = { facilityId: 'f1', changes: {} };

  it('accepts partial changes and strips an attempted record status change', async () => {
    const customValues = {
      year: 2026,
      declared: true,
      choices: ['a'],
      old: null,
    };
    const body = await parse(BatchUpdateFacilityDto, {
      items: [
        {
          facilityId: 'f1',
          changes: {
            commandCenter: { code: null },
            industryId: null,
            customValues,
            facilityRecordStatus: FacilityRecordStatus.ACTIVE,
          },
        },
        item,
      ],
    });
    expect(body.items[0]).toEqual({
      facilityId: 'f1',
      changes: {
        commandCenter: { code: null },
        industryId: null,
        customValues,
      },
    });
    expect(body.items[0].changes).not.toHaveProperty('facilityRecordStatus');
    expect(body.items[1]).toEqual(item);
  });

  it('accepts exactly 5000 items', async () => {
    const items = Array.from({ length: 5000 }, () => item);
    await expect(parse(BatchUpdateFacilityDto, { items })).resolves.toEqual({
      items,
    });
  });

  it.each([
    {},
    { items: [] },
    { items: item },
    { items: [null] },
    { items: [[item]] },
    { items: [{ changes: {} }] },
    { items: [{ ...item, facilityId: 123 }] },
    { items: [{ facilityId: 'f1' }] },
    { items: [{ ...item, changes: null }] },
    { items: [{ ...item, changes: [] }] },
    { items: [{ ...item, changes: { name: '' } }] },
    { items: [{ ...item, changes: { name: null } }] },
    { items: [{ ...item, changes: { industryId: 123 } }] },
    { items: [{ ...item, changes: { commandCenter: { code: 123 } } }] },
  ])('rejects malformed input %#', async (body) => {
    await expect(parse(BatchUpdateFacilityDto, body)).rejects.toThrow();
  });

  it('rejects more than 5000 items', async () => {
    const items = Array.from({ length: 5001 }, () => item);
    await expect(parse(BatchUpdateFacilityDto, { items })).rejects.toThrow();
  });
});

describe('facility pagination query validation', () => {
  const parsePageSize = (pageSize: string) =>
    pipe.transform(
      { page: '1', pageSize },
      { type: 'query', metatype: PageSizeQuery },
    );

  it('accepts pageSize zero', async () => {
    await expect(parsePageSize('0')).resolves.toMatchObject({
      page: 1,
      pageSize: 0,
    });
  });

  it('rejects negative page sizes', async () => {
    await expect(parsePageSize('-1')).rejects.toThrow();
  });
});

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
