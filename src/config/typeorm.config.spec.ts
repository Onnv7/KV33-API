import { DataSource } from 'typeorm';
import { convertPenalties } from './convert-penalties';
import { convertInspectionTypes } from './convert-inspection-types';
import { convertPenaltyColumns } from './convert-penalty-columns';
import { createOutreachColumns } from './create-outreach-columns';
import { createFiguresColumns } from './create-figures-columns';
import { convertReportColumns } from './convert-report-columns';
import { convertFacilityClassification } from './convert-facility-classification';
import { convertFacilityColumns } from './convert-facility-columns';
import { prepareInspectionFacilityStatus } from './prepare-inspection-facility-status';
import { convertFacilityStatus } from './convert-facility-status';
import { mergeDissolvedStatus } from './merge-dissolved-status';
import { recordReportAppendix2 } from './record-report-appendix2';
import { snapshotReportFacilities } from './snapshot-report-facilities';
import { createFacilityGroups } from './create-facility-groups';
import { createWards } from './create-wards';
import { createScheduleSourceColumns } from './create-schedule-source-columns';
import { splitFacilityAppendix } from './split-facility-appendix';
import { splitFacilityBuiltins } from './split-facility-builtins';
import { typeOrmConfigAsync } from './typeorm.config';
import { removeFirefightingRole } from './remove-firefighting-role';
import { seedAutomation } from './seed-automation';

jest.mock('typeorm', () => ({ DataSource: jest.fn() }));
jest.mock('./convert-penalties');
jest.mock('./convert-inspection-types');
jest.mock('./convert-penalty-columns');
jest.mock('./create-outreach-columns');
jest.mock('./create-figures-columns');
jest.mock('./convert-report-columns');
jest.mock('./convert-facility-columns');
jest.mock('./convert-facility-classification');
jest.mock('./prepare-inspection-facility-status');
jest.mock('./convert-facility-status');
jest.mock('./merge-dissolved-status');
jest.mock('./record-report-appendix2');
jest.mock('./snapshot-report-facilities', () => ({
  snapshotReportFacilities: jest.fn(),
}));
jest.mock('./create-facility-groups');
jest.mock('./split-facility-builtins');
jest.mock('./split-facility-appendix');
jest.mock('./create-wards');
jest.mock('./create-schedule-source-columns');
jest.mock('./remove-firefighting-role');
jest.mock('./seed-automation');
void removeFirefightingRole;

it('converts facility columns after synchronization and report columns', async () => {
  const source = { initialize: jest.fn(), synchronize: jest.fn() };
  source.initialize.mockResolvedValue(source);
  jest
    .mocked(DataSource)
    .mockImplementation(() => source as unknown as DataSource);
  const factory = typeOrmConfigAsync.dataSourceFactory;
  expect(await factory({ type: 'mysql' })).toBe(source);
  const calls = [
    source.initialize,
    convertPenalties,
    convertInspectionTypes,
    prepareInspectionFacilityStatus,
    source.synchronize,
    convertPenaltyColumns,
    createOutreachColumns,
    createFiguresColumns,
    convertReportColumns,
    convertFacilityColumns,
    convertFacilityClassification,
    convertFacilityStatus,
    mergeDissolvedStatus,
    createFacilityGroups,
    splitFacilityBuiltins,
    splitFacilityAppendix,
    recordReportAppendix2,
    createWards,
    createScheduleSourceColumns,
    snapshotReportFacilities,
    seedAutomation,
  ].map((call) => jest.mocked(call).mock.invocationCallOrder[0]);
  expect(createOutreachColumns).toHaveBeenCalledWith(source);
  expect(createFiguresColumns).toHaveBeenCalledWith(source);
  expect(seedAutomation).toHaveBeenCalledWith(source);
  expect(calls).toEqual([...calls].sort((a, b) => a - b));
});
