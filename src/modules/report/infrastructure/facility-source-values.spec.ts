import { withFacilitySourceValues } from './facility-source-values';

it('merges live facility source values with custom values', () => {
  expect(
    withFacilitySourceValues({ src_ward: 'Ward' }, { custom: 'value' }),
  ).toMatchObject({ ward: 'Ward', custom: 'value' });
});
