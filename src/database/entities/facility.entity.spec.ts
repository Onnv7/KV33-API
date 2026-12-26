import { getMetadataArgsStorage } from 'typeorm';
import { FacilityEntity } from './facility.entity';

test.each(['commandCenter'])(
  'saving a facility also saves its %s',
  (propertyName) => {
    const relation = getMetadataArgsStorage().relations.find(
      (r) => r.target === FacilityEntity && r.propertyName === propertyName,
    );
    expect(relation?.options.cascade).toEqual(
      expect.arrayContaining(['insert', 'update']),
    );
  },
);

it('keeps the legacy scale nullable without cascading writes', () => {
  const relation = getMetadataArgsStorage().relations.find(
    (entry) =>
      entry.target === FacilityEntity &&
      entry.propertyName === 'legacyFacilityScale',
  );
  expect(relation?.options).toEqual({ nullable: true });
});
