import { FacilityError } from './facility-error';
import type {
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';

function appendixRule(columns: TableColumn[]) {
  const appendix = columns.find(
    (column) =>
      column.role === 'appendix' &&
      !column.hidden &&
      column.type === 'MULTI_DROPLIST',
  );
  const available = (id: string) =>
    appendix?.options.some((option) => option.id === id && !option.hidden);
  return { appendix, available };
}

function isApproval(column: TableColumn) {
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
  const { appendix, available } = appendixRule(columns);
  const selected = appendix && values[appendix.id];
  if (
    Array.isArray(selected) &&
    available('APPENDIX_2_GROUP_1') &&
    available('APPENDIX_2_GROUP_2') &&
    selected.includes('APPENDIX_2_GROUP_1') &&
    selected.includes('APPENDIX_2_GROUP_2')
  ) {
    throw new FacilityError('invalid-data');
  }
  if (outsideAppendix3(columns, values)) {
    for (const column of columns.filter(isApproval)) delete values[column.id];
  }
  return Object.keys(values).length ? values : null;
}

export const classificationRules = {
  isOptional: classificationOptional,
  finalize: facilityClassification,
};
