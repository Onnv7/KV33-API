import { LocationController } from './location.controller';
import type { LocationService } from '../location.service';

it('wraps the resolved link in data so the web reads data.url', async () => {
  const service = {
    resolve: jest
      .fn()
      .mockResolvedValue({ url: 'https://www.google.com/maps/place/x' }),
  } as unknown as LocationService;
  await expect(
    new LocationController(service).resolve({
      url: 'https://maps.app.goo.gl/a',
    }),
  ).resolves.toEqual({
    message: 'Đã đọc link bản đồ.',
    data: { url: 'https://www.google.com/maps/place/x' },
  });
});
