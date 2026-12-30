import { ValidationPipe } from '@nestjs/common';
import { PenaltyListRequest } from '../../penalty/presentation/penalty.request';
import { OutreachListRequest } from '../../outreach/presentation/outreach.request';
import { FacetFilterRequest } from './facet.request';
import { PendingReportRequest, ReportListRequest } from './report.request';

const pipe = new ValidationPipe({ transform: true, whitelist: true });
const columnId = '0f8fad5b-d9cb-469f-a165-70867728950e';

function transform(metatype: new () => object, query: object) {
  return pipe.transform(query, { type: 'query', metatype }) as Promise<
    Record<string, unknown>
  >;
}

it.each(['field', 'industry', 'ward', 'type', 'officer'])(
  'accepts %s as one value or repeated values',
  async (key) => {
    await expect(
      transform(FacetFilterRequest, { [key]: 'one' }),
    ).resolves.toMatchObject({ [key]: ['one'] });
    await expect(
      transform(FacetFilterRequest, { [key]: ['one', 'none'] }),
    ).resolves.toMatchObject({ [key]: ['one', 'none'] });
    await expect(
      transform(FacetFilterRequest, { [key]: 'x'.repeat(101) }),
    ).rejects.toThrow();
  },
);

it('accepts up to 200 column filters including false', async () => {
  const columns = Array.from({ length: 200 }, (_, index) =>
    index % 2 ? `${columnId}:false` : `${columnId}:OPTION_${index}`,
  );
  await expect(
    transform(FacetFilterRequest, { columns }),
  ).resolves.toMatchObject({ columns });
  await expect(
    transform(FacetFilterRequest, {
      columns: [...columns, `${columnId}:none`],
    }),
  ).rejects.toThrow();
});

it('accepts facility source filters for supported keys only', async () => {
  await expect(
    transform(FacetFilterRequest, { source: 'ward:Phường 1' }),
  ).resolves.toMatchObject({ source: ['ward:Phường 1'] });
  await expect(
    transform(FacetFilterRequest, {
      source: ['managementOfficer:none', 'field:Kho', 'industry:Xăng'],
    }),
  ).resolves.toMatchObject({
    source: ['managementOfficer:none', 'field:Kho', 'industry:Xăng'],
  });
  await expect(
    transform(FacetFilterRequest, { source: 'name:x' }),
  ).rejects.toThrow();
  await expect(
    transform(FacetFilterRequest, { source: 'ward:' }),
  ).rejects.toThrow();
});

it('accepts officerId as one value or repeated values on every list', async () => {
  for (const metatype of [
    ReportListRequest,
    PendingReportRequest,
    PenaltyListRequest,
    OutreachListRequest,
  ]) {
    await expect(
      transform(metatype, { officerId: 'a' }),
    ).resolves.toMatchObject({ officerId: ['a'] });
    await expect(
      transform(metatype, { officerId: ['a', 'b'] }),
    ).resolves.toMatchObject({ officerId: ['a', 'b'] });
  }
});

it('accepts report yes/no and facility status filters', async () => {
  await expect(
    transform(ReportListRequest, {
      penalty: 'true',
      postponed: ['true', 'false'],
      facilityStatus: ['ACTIVE', 'none'],
    }),
  ).resolves.toMatchObject({
    penalty: ['true'],
    postponed: ['true', 'false'],
    facilityStatus: ['ACTIVE', 'none'],
  });
  await expect(
    transform(ReportListRequest, { penalty: 'yes' }),
  ).rejects.toThrow();
});

it('accepts pending status values', async () => {
  await expect(
    transform(PendingReportRequest, { pendingStatus: 'overdue' }),
  ).resolves.toMatchObject({ pendingStatus: ['overdue'] });
  await expect(
    transform(PendingReportRequest, {
      pendingStatus: ['postponed', 'today'],
    }),
  ).resolves.toMatchObject({ pendingStatus: ['postponed', 'today'] });
  await expect(
    transform(PendingReportRequest, { pendingStatus: 'late' }),
  ).rejects.toThrow();
});

it('accepts ward, columns and facility sources on outreach', async () => {
  await expect(
    transform(OutreachListRequest, {
      ward: ['A', 'none'],
      columns: `${columnId}:true`,
      source: 'ward:A',
    }),
  ).resolves.toMatchObject({
    ward: ['A', 'none'],
    columns: [`${columnId}:true`],
    source: ['ward:A'],
  });
});
