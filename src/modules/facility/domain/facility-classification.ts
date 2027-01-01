import type {
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';

export function isAppendix(column: TableColumn) {
  return (
    column.role === 'appendix' &&
    !column.hidden &&
    column.type === 'MULTI_DROPLIST'
  );
}

function appendixRule(columns: TableColumn[]) {
  const appendix = columns.find(isAppendix);
  const available = (id: string) =>
    appendix?.options.some((option) => option.id === id && !option.hidden);
  return { appendix, available };
}

export function isApproval(column: TableColumn) {
  return (
    column.role === 'approval' && !column.hidden && column.type === 'SELECT'
  );
}

function outsideAppendix3(columns: TableColumn[], values: CustomValues) {
  const { appendix, available } = appendixRule(columns);
  const selected = appendix && values[appendix.id];
  return Boolean(
    available('APPENDIX_3') &&
    (!Array.isArray(selected) || !selected.includes('APPENDIX_3')),
  );
}

function classificationOptional(
  columns: TableColumn[],
  column: TableColumn,
  values: CustomValues,
) {
  return isApproval(column) && outsideAppendix3(columns, values);
}

export function facilityClassification(
  columns: TableColumn[],
  merged: CustomValues | null,
): CustomValues | null {
  const values = { ...merged };
  if (outsideAppendix3(columns, values)) {
    for (const column of columns.filter(isApproval)) delete values[column.id];
  }
  return Object.keys(values).length ? values : null;
}

export const classificationRules = {
  isOptional: classificationOptional,
  finalize: facilityClassification,
};
