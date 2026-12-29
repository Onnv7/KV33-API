import type { DataSource } from 'typeorm';
import { createWards } from './create-wards';

it('inserts distinct existing and default wards without replacing existing entries', async () => {
  const query = jest.fn(() => Promise.resolve([]));
  await createWards({ query } as unknown as DataSource);
  expect(query).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledWith(
    expect.stringMatching(/INSERT IGNORE INTO ward \(id, name, is_active\)/),
    ['Dĩ An', 'Tân Đông Hiệp', 'Đông Hòa'],
  );
  const [sql] = query.mock.calls[0] as unknown as [string];
  expect(sql).toContain('SELECT TRIM(ward) AS name FROM facility');
  expect(sql).toContain('UNION SELECT TRIM(ward) FROM outreach');
});
