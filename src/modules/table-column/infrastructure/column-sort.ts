export function jsonSortValue(column: string, pathParameter: string) {
  const value = `JSON_EXTRACT(${column}, :${pathParameter})`;
  return `CASE WHEN JSON_TYPE(${value}) = 'ARRAY'
            THEN CAST(JSON_QUOTE(JSON_UNQUOTE(${value})) AS JSON)
            ELSE ${value} END`;
}
