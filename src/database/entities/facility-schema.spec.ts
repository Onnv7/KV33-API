import 'reflect-metadata';
import {
  DataSource,
  getMetadataArgsStorage,
  Table,
  TableColumn,
} from 'typeorm';
import { CommandCenterEntity } from './command-center.entity';
import { FacilityEntity } from './facility.entity';

it('changes only address nullability using non-destructive MySQL CHANGE statements', async () => {
  const source = new DataSource({ type: 'mysql', database: 'test' });
  const runner = source.createQueryRunner();
  runner.enableSqlMemory();
  const query = jest
    .spyOn(runner, 'query')
    .mockRejectedValue(new Error('Unexpected database access'));
  for (const name of ['streetName', 'neighborhood', 'ward']) {
    const definition = getMetadataArgsStorage().columns.find(
      (column) =>
        column.target === FacilityEntity && column.propertyName === name,
    );
    expect(definition.options).toMatchObject({
      type: 'varchar',
      nullable: true,
    });
    const oldColumn = new TableColumn({
      name: definition.options.name,
      type: 'varchar',
      length: '255',
      isNullable: false,
    });
    const newColumn = oldColumn.clone();
    newColumn.isNullable = definition.options.nullable;
    await runner.changeColumn(
      new Table({ name: 'facility', columns: [oldColumn] }),
      oldColumn,
      newColumn,
    );
  }
  expect(runner.getMemorySql().upQueries.map(({ query }) => query)).toEqual([
    'ALTER TABLE `facility` CHANGE `street_name` `street_name` varchar(255) NULL',
    'ALTER TABLE `facility` CHANGE `neighborhood` `neighborhood` varchar(255) NULL',
    'ALTER TABLE `facility` CHANGE `ward` `ward` varchar(255) NULL',
  ]);
  expect(query).not.toHaveBeenCalled();
});

it('keeps the existing unique nullable code columns and nullable industry relation', () => {
  for (const [target, propertyName] of [
    [FacilityEntity, 'pc07RecordCode'],
    [CommandCenterEntity, 'code'],
  ] as const) {
    const definition = getMetadataArgsStorage().columns.find(
      (column) =>
        column.target === target && column.propertyName === propertyName,
    );
    expect(definition.options).toMatchObject({
      type: 'varchar',
      unique: true,
      nullable: true,
    });
  }
  const industry = getMetadataArgsStorage().relations.find(
    (relation) =>
      relation.target === FacilityEntity &&
      relation.propertyName === 'industry',
  );
  expect(industry.options.nullable).not.toBe(false);
});
