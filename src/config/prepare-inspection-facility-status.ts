import type { DataSource } from 'typeorm';

export async function prepareInspectionFacilityStatus(dataSource: DataSource) {
  const columns = await dataSource.query<
    { COLUMN_TYPE: string; IS_NULLABLE: string; COLUMN_DEFAULT: unknown }[]
  >(
    `SELECT COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'inspection'
       AND column_name = 'facility_status'`,
  );
  const column = columns[0];
  if (!column) return;
  if (
    column.COLUMN_TYPE.toLowerCase() !== 'varchar(36)' ||
    column.IS_NULLABLE !== 'YES' ||
    column.COLUMN_DEFAULT !== null
  ) {
    await dataSource.query(
      'ALTER TABLE inspection MODIFY COLUMN facility_status varchar(36) NULL',
    );
  }
}
