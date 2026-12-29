import { BadRequestException } from '@nestjs/common';
import { LocationService } from './location.service';

describe('LocationService', () => {
  const originalFetch = global.fetch;
  let service: LocationService;

  beforeEach(() => {
    service = new LocationService();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('rejects non-Google hosts and HTTP URLs', async () => {
    await expect(
      service.resolve('https://example.com/maps'),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.resolve('http://maps.app.goo.gl/abc'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(global.fetch).toBe(originalFetch);
  });

  it('follows a short link to a Google Maps URL', async () => {
    const request = jest.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: {
          location: 'https://www.google.com/maps/place/Test/@10.77,106.70,15z',
        },
      }),
    ) as jest.MockedFunction<typeof fetch>;
    global.fetch = request;

    await expect(
      service.resolve('https://maps.app.goo.gl/abc'),
    ).resolves.toEqual({
      url: 'https://www.google.com/maps/place/Test/@10.77,106.70,15z',
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1]).toMatchObject({
      method: 'GET',
      redirect: 'manual',
    });
  });

  it('refuses redirects to non-Google hosts', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: 'https://evil.com/path' },
      }),
    ) as jest.MockedFunction<typeof fetch>;

    await expect(
      service.resolve('https://maps.app.goo.gl/abc'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stops after five redirects', async () => {
    const request = jest.fn().mockImplementation((input) => {
      const url = new URL(String(input));
      const count = Number(url.pathname.slice(1)) + 1;
      return new Response(null, {
        status: 302,
        headers: { location: `https://maps.app.goo.gl/${count}` },
      });
    }) as jest.MockedFunction<typeof fetch>;
    global.fetch = request;

    await expect(
      service.resolve('https://maps.app.goo.gl/0'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(request).toHaveBeenCalledTimes(6);
  });
});
