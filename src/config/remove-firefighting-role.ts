import type { DataSource } from 'typeorm';

const firefightingRole = 'FIREFIGHTING_OFFICER_ROLE';
const inspectionRole = 'INSPECTION_OFFICER_ROLE';

const roleTables = ['account', 'account_role', 'role'];

export async function removeFirefightingRole(dataSource: DataSource) {
  const tables = await dataSource.query<unknown[]>(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name IN (?)`,
    [roleTables],
  );
  if (tables.length < roleTables.length) return;

  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();

  try {
    await runner.manager.query(
      `UPDATE account target
       INNER JOIN role old_role ON old_role.name = ?
       INNER JOIN role new_role ON new_role.name = ?
       SET target.role_id = new_role.id
       WHERE target.role_id = old_role.id`,
      [firefightingRole, inspectionRole],
    );
    await runner.manager.query(
      `DELETE old_account_role
       FROM account_role old_account_role
       INNER JOIN role old_role ON old_role.id = old_account_role.role_id
       INNER JOIN role new_role ON new_role.name = ?
       INNER JOIN account_role new_account_role
         ON new_account_role.account_id = old_account_role.account_id
        AND new_account_role.role_id = new_role.id
       WHERE old_role.name = ?`,
      [inspectionRole, firefightingRole],
    );
    await runner.manager.query(
      `UPDATE account_role old_account_role
       INNER JOIN role old_role ON old_role.id = old_account_role.role_id
       INNER JOIN role new_role ON new_role.name = ?
       SET old_account_role.role_id = new_role.id
       WHERE old_role.name = ?`,
      [inspectionRole, firefightingRole],
    );
    await runner.manager.query(
      `DELETE old_role FROM role old_role
       WHERE old_role.name = ?
         AND NOT EXISTS (SELECT 1 FROM account WHERE role_id = old_role.id)
         AND NOT EXISTS (SELECT 1 FROM account_role WHERE role_id = old_role.id)`,
      [firefightingRole],
    );
    await runner.commitTransaction();
  } catch (error) {
    await runner.rollbackTransaction();
    throw error;
  } finally {
    await runner.release();
  }
}
