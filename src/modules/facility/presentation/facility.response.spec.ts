import { Role } from '../../../shared/domain/enums';
import type { Facility } from '../application/facility-port';
import { GetFacilityResponse } from './facility.response';
import { CreateFacilityResponse } from './facility-write.response';

it.each([null, { code: null }])(
  'returns null-safe fields for a facility with command center %j',
  (commandCenter) => {
    const facility = {
      updatedAt: new Date('2026-12-01'),
      id: 'facility',
      name: 'Facility',
      commandCenter,
      industry: null,
      streetName: null,
      neighborhood: null,
      ward: null,
      pc07RecordCode: null,
    } as Facility;
    for (const response of [
      CreateFacilityResponse.fromFacility(facility),
      GetFacilityResponse.fromFacility(
        facility,
        'batch',
        Role.INSPECTION_OFFICER,
      ),
    ]) {
      expect(response).toMatchObject({
        commandCenter: { code: null },
        industry: null,
        field: null,
        streetName: null,
        neighborhood: null,
        ward: null,
        pc07RecordCode: null,
      });
    }
  },
);

it('returns a null field when an industry has no loaded field', () => {
  const facility = {
    updatedAt: new Date('2026-12-01'),
    id: 'facility',
    name: 'Facility',
    industry: { id: 'industry', name: 'Industry' },
  } as Facility;
  expect(CreateFacilityResponse.fromFacility(facility)).toMatchObject({
    industry: { id: 'industry', name: 'Industry' },
    field: null,
  });
});
