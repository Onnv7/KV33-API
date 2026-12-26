import { FacilityError } from './facility-error';
import type {
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';

export function facilityClassification(
  columns: TableColumn[],
  merged: CustomValues | null,
): CustomValues | null {
  const values = { ...merged };
  const appendix = columns.find(
    (column) =>
      column.role === 'appendix' &&
      !column.hidden &&
      column.type === 'MULTI_DROPLIST',
  );
  const available = (id: string) =>
    appendix?.options.some((option) => option.id === id && !option.hidden);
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
  if (
    appendix &&
    available('APPENDIX_3') &&
    (!Array.isArray(selected) || !selected.includes('APPENDIX_3'))
  ) {
    for (const column of columns) {
      const value = values[column.id];
      if (
        column.role === 'approval' &&
        !column.hidden &&
        column.type === 'SELECT' &&
        column.options.some((option) => option.id === value && !option.hidden)
      ) {
        delete values[column.id];
      }
    }
  }
  return Object.keys(values).length ? values : null;
}
