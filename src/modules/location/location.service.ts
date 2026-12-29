import {
  BadRequestException,
  Injectable,
  BadGatewayException,
} from '@nestjs/common';

const allowedHosts = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'google.com',
  'www.google.com',
  'maps.google.com',
]);

const isGoogleHost = (host: string) =>
  allowedHosts.has(host) || host.endsWith('.google.com');
function consentTarget(url: URL) {
  if (url.hostname !== 'consent.google.com') return null;
  const target = url.searchParams.get('continue');
  if (!target || !URL.canParse(target)) return null;
  const parsed = new URL(target);
  return parsed.protocol === 'https:' && isGoogleHost(parsed.hostname)
    ? parsed.toString()
    : null;
}

const redirectStatuses = new Set([301, 302, 303, 307, 308]);

@Injectable()
export class LocationService {
  async resolve(input: unknown): Promise<{ url: string }> {
    if (typeof input !== 'string' || input.length > 500) {
      throw new BadRequestException('Invalid location URL.');
    }

    let current: URL;
    try {
      current = new URL(input);
    } catch {
      throw new BadRequestException('Invalid location URL.');
    }

    if (
      current.protocol !== 'https:' ||
      (current.hostname !== 'maps.app.goo.gl' &&
        !(
          current.hostname === 'goo.gl' && current.pathname.startsWith('/maps')
        ))
    ) {
      throw new BadRequestException('Invalid location URL.');
    }

    for (let hop = 0; hop <= 5; hop += 1) {
      if (
        isGoogleHost(current.hostname) &&
        current.hostname !== 'maps.app.goo.gl' &&
        current.hostname !== 'goo.gl'
      ) {
        return { url: consentTarget(current) ?? current.toString() };
      }

      let response: Response;
      try {
        response = await fetch(current, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw new BadGatewayException('Could not resolve location link.');
      }

      if (!redirectStatuses.has(response.status)) {
        return { url: current.toString() };
      }
      if (hop === 5) {
        throw new BadRequestException('Location link has too many redirects.');
      }

      const location = response.headers.get('location');
      if (!location)
        throw new BadRequestException('Invalid location redirect.');

      try {
        const next = new URL(location, current);
        if (next.protocol !== 'https:' || !isGoogleHost(next.hostname)) {
          throw new BadRequestException('Invalid location redirect.');
        }
        current = next;
      } catch (error) {
        if (error instanceof BadRequestException) throw error;
        throw new BadRequestException('Invalid location redirect.');
      }
    }

    throw new BadRequestException('Location link has too many redirects.');
  }
}
