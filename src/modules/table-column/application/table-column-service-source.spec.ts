import { TableColumnService } from './table-column-service';
import type {
  TableColumnStore,
  TableColumnTransaction,
} from './table-column-port';
import { TableColumnError, type TableColumn } from '../domain/table-column';

function setup(source?: Partial<TableColumn>) {
  const save = jest.fn().mockResolvedValue(undefined);
  const transaction = {
    columns: [{ id: 'existing', label: 'Existing', position: 0 }],
    groups: [],
    save,
  } as unknown as TableColumnTransaction;
  const store = {
    manage: jest.fn().mockResolvedValue(source ? [source] : []),
    change: jest.fn(
      (_table, operation: (tx: TableColumnTransaction) => Promise<void>) =>
        operation(transaction),
    ),
  } as unknown as TableColumnStore;
  return { service: new TableColumnService(store), save, transaction };
}
const input = {
  label: 'Source',
  type: 'TEXT' as const,
  required: true,
  sourceKey: 'source',
  options: [],
};

it('rejects source columns on facility', async () => {
  await expect(setup().service.add('facility', input)).rejects.toThrow(
    TableColumnError,
  );
});
it('rejects unknown source keys', async () => {
  await expect(setup().service.add('report', input)).rejects.toThrow(
    TableColumnError,
  );
});
it('copies custom source type and clears options and rules', async () => {
  const { service, save } = setup({
    id: 'source',
    builtin: false,
    type: 'SELECT',
  });
  await service.add('report', input);
  expect(save).toHaveBeenCalledWith([
    expect.objectContaining({
      sourceKey: 'source',
      type: 'SELECT',
      options: [],
      rules: {},
      required: false,
    }),
  ]);
});
it('rejects a changed source key', async () => {
  const { service, transaction } = setup();
  transaction.columns.push({
    id: 'column',
    sourceKey: 'ward',
  } as TableColumnTransaction['columns'][number]);
  await expect(
    service.update('report', 'column', { sourceKey: 'field' }),
  ).rejects.toThrow(TableColumnError);
});

it('allows facility source columns on the inspection schedule', async () => {
  const { service, save } = setup();
  await service.add('schedule', { ...input, sourceKey: 'ward' });
  expect(save).toHaveBeenCalledWith([
    expect.objectContaining({ sourceKey: 'ward', type: 'TEXT' }),
  ]);
});

it('allows only one facility-name column on the schedule', async () => {
  const { service, transaction } = setup();
  transaction.columns.push({
    id: 'column',
    sourceKey: 'name',
  } as TableColumnTransaction['columns'][number]);
  await expect(
    service.add('schedule', { ...input, sourceKey: 'name' }),
  ).rejects.toThrow(TableColumnError);
});

it.each(['hide', 'remove'])('refuses to %s a locked source', async (action) => {
  const { service, transaction } = setup();
  transaction.columns.push({
    id: 'column',
    sourceKey: 'name',
    locked: true,
  } as TableColumnTransaction['columns'][number]);
  await expect(
    action === 'hide'
      ? service.update('schedule', 'column', { hidden: true })
      : service.remove('schedule', 'column'),
  ).rejects.toThrow(TableColumnError);
});
