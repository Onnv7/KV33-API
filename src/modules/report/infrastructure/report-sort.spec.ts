import type { SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import type { TableColumn } from '../../table-column/domain/table-column';
import { applyReportTextFilters, reportSortExpression } from './report-sort';

const customColumn = {
  id: '18d1d800-3a66-4b03-8a6e-3d4102f6bcd1',
  sourceKey: null,
} as TableColumn;

describe('report sorting and text filters', () => {
  it('accepts built in sort fields and rejects values outside the whitelist', () => {
    expect(reportSortExpression('facility', [], [])).toBe(
      "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(i.facilitySnapshot, '$.name')), facility.name)",
    );
    expect(reportSortExpression('report-dates', [], [])).toBe('i.reportedAt');
    expect(reportSortExpression('inject', [], [])).toBeUndefined();
    expect(
      reportSortExpression(
        'column:18d1d800-3a66-4b03-8a6e-3d4102f6bcd1',
        [customColumn],
        [],
      ),
    ).toContain('JSON_EXTRACT(i.customValues');
    expect(
      reportSortExpression(
        'column:18d1d800-3a66-4b03-8a6e-3d4102f6bcd1',
        [],
        [],
      ),
    ).toBeUndefined();
  });

  it('uses a bound LIKE parameter for contains filters', () => {
    const andWhere = jest.fn();
    const query = {
      andWhere,
    } as unknown as SelectQueryBuilder<InspectionEntity>;
    applyReportTextFilters(
      query,
      ['18d1d800-3a66-4b03-8a6e-3d4102f6bcd1:guide'],
      [customColumn],
      [],
    );
    expect(andWhere).toHaveBeenCalledWith(
      'JSON_UNQUOTE(JSON_EXTRACT(i.customValues, \'$."18d1d800-3a66-4b03-8a6e-3d4102f6bcd1"\')) LIKE :reportText0',
      { reportText0: '%guide%' },
    );
  });
});
