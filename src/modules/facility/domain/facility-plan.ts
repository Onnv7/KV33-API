export const planImageLimits = { image: 2 * 1024 * 1024, thumb: 300 * 1024 };
export const maxPlanImages = 10;
export const maxPlanCaptionLength = 100;
export const planMimeTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PlanMime = (typeof planMimeTypes)[number];
export type PlanImageKind = keyof typeof planImageLimits;

export class FacilityPlanError extends Error {
  constructor(
    readonly reason: 'invalid' | 'not-found' | 'limit',
    message: string,
  ) {
    super(message);
  }
}

const jpeg = Buffer.from([0xff, 0xd8, 0xff]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function detectPlanMime(bytes: Buffer): PlanMime | undefined {
  if (bytes.subarray(0, jpeg.length).equals(jpeg)) return 'image/jpeg';
  if (bytes.subarray(0, png.length).equals(png)) return 'image/png';
  if (
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp';
  }
}

export function validatePlanImage(
  bytes: Buffer | undefined,
  kind: PlanImageKind,
) {
  const label = kind === 'image' ? 'Ảnh sơ đồ' : 'Ảnh thu nhỏ';
  const size = kind === 'image' ? '2 MB' : '300 KB';
  if (!bytes?.length)
    throw new FacilityPlanError('invalid', `${label} là bắt buộc.`);
  if (bytes.length > planImageLimits[kind])
    throw new FacilityPlanError(
      'invalid',
      `${label} không được vượt quá ${size}.`,
    );
  const mime = detectPlanMime(bytes);
  if (!mime)
    throw new FacilityPlanError(
      'invalid',
      `${label} phải có định dạng JPEG, PNG hoặc WebP.`,
    );
  return mime;
}

export function planCaption(value: unknown) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || [...value].length > maxPlanCaptionLength)
    throw new FacilityPlanError(
      'invalid',
      'Chú thích phải là văn bản tối đa 100 ký tự.',
    );
  return value;
}

export function validatePlanOrder(
  ids: unknown,
  currentIds: string[],
): asserts ids is string[] {
  const current = new Set(currentIds);
  if (
    !Array.isArray(ids) ||
    ids.length !== current.size ||
    new Set(ids).size !== current.size ||
    !ids.every((id: unknown) => typeof id === 'string' && current.has(id))
  ) {
    throw new FacilityPlanError(
      'invalid',
      'Thứ tự phải chứa đúng toàn bộ mã ảnh của cơ sở.',
    );
  }
}
