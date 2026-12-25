import { getMetadataArgsStorage } from 'typeorm';
import { FacilityEntity } from './facility.entity';

// Without these cascades the scale and command center are dropped silently.
test.each(['facilityScale', 'commandCenter'])(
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
