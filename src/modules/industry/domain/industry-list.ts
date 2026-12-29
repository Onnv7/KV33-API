export const FIELD_CODE_LENGTH = 4;
export const INDUSTRY_CODE_LENGTH = 7;
const MAX_NAME_LENGTH = 255;

export function normalizeListName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ');
  return name === '' || name.length > MAX_NAME_LENGTH ? null : name;
}

export function normalizeListCode(value: string, maxLength: number) {
  const code = value.trim();
  return code === '' || code.length > maxLength || /\s/.test(code)
    ? null
    : code;
}
