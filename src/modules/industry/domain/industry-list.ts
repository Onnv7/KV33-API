const MAX_NAME_LENGTH = 255;

export function normalizeListName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ');
  return name === '' || name.length > MAX_NAME_LENGTH ? null : name;
}
