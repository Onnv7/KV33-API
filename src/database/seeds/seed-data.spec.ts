import {
  readSeed,
  seedFacilityCustomValues,
  type SeedFacility,
} from './seed-data';

it('gives fresh fake facilities custom values without writing legacy fields', () => {
  const facilities = readSeed<SeedFacility>(
    'src/database/seeds/data/fake/facility.data.json',
  );
  const columns = [
    'Năm thành lập',
    'Số tầng',
    'Tổng diện tích (m²)',
    'Thể tích (m³)',
    'Đã khai báo CSDL trung tâm chỉ huy?',
    'Đã cam kết truyền tin?',
    'Đã lắp đặt thiết bị truyền tin?',
  ].map((label, id) => ({ id: String(id), label }));
  for (const facility of facilities) {
    const values = seedFacilityCustomValues(facility, columns);
    expect(values).toMatchObject({
      '0': facility.establishedYear,
      '1': facility.numberOfFloors,
      '2': facility.totalArea,
      '3': facility.volume,
    });
    expect(values['4']).toBe(facility.commandCenter.isDbDeclared || undefined);
    expect(values['5']).toBe(
      facility.commandCenter.isTransmissionCommitted || undefined,
    );
    expect(values['6']).toBe(
      facility.commandCenter.hasInstalledTransmission || undefined,
    );
  }
});

it('seeds classification by role after label overrides and orders appendix values by options', () => {
  const [facility] = readSeed<SeedFacility>(
    'src/database/seeds/data/fake/facility.data.json',
  );
  const options = [
    'APPENDIX_7',
    'APPENDIX_3',
    'APPENDIX_2_GROUP_2',
    'APPENDIX_2_GROUP_1',
  ].map((id) => ({ id, label: id, hidden: false }));
  const values = seedFacilityCustomValues(facility, [
    { id: 'status', role: 'facilityStatus', label: 'Renamed status' },
    { id: 'owner', role: 'ownerType', label: 'Renamed owner' },
    { id: 'approval', role: 'approval', label: 'Renamed approval' },
    {
      id: 'appendix',
      role: 'appendix',
      label: 'Renamed classification',
      options,
    },
  ]);
  expect(values).toEqual({
    status: facility.facilityStatus,
    owner: facility.ownerType,
    approval: facility.fireSafetyApprovalStatus,
    appendix: options
      .filter(({ id }) => facility.facilityAppendixList.includes(id as never))
      .map(({ id }) => id),
  });
});
