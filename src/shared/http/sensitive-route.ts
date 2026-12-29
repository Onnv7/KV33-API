import { SetMetadata } from '@nestjs/common';

export const sensitiveResponseMetadata = Symbol('sensitiveResponse');

export const SensitiveResponse = () =>
  SetMetadata(sensitiveResponseMetadata, true);

export function redactSensitiveUrl(url: string) {
  return url
    .replace(
      /(\/notify\/(?:zalo\/webhook|files)\/)[^/?]+\/?(?:\?.*)?$/i,
      '$1[ẩn]',
    )
    .replace(/(\/public\/facility-share\/)[^/?]+/i, '$1[ẩn]');
}
