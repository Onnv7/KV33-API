import type { DataSource } from 'typeorm';
import type { Role } from '../../shared/domain/enums';
import { pickSingleRole } from '../../modules/account/domain/single-role';

type LegacyRoleRow = { accountId: string; username: string; role: Role };

export async function assignSingleRoles(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const legacyTable = await manager.query<unknown[]>(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'account_role'`,
    );
    if (!legacyTable.length) return;

    const rows = await manager.query<LegacyRoleRow[]>(
      `SELECT a.id AS accountId, a.username AS username, r.name AS role
       FROM account a
       JOIN account_role ar ON ar.account_id = a.id
       JOIN role r ON r.id = ar.role_id
       WHERE a.role_id IS NULL`,
    );
    const accounts = new Map<string, { username: string; roles: Role[] }>();
    for (const { accountId, username, role } of rows) {
      const account = accounts.get(accountId) ?? { username, roles: [] };
      account.roles.push(role);
      accounts.set(accountId, account);
    }

    for (const [accountId, { username, roles }] of accounts) {
      await manager.query(
        `UPDATE account
         SET role_id = (SELECT id FROM role WHERE name = ? LIMIT 1),
             updated_at = updated_at
         WHERE id = ? AND role_id IS NULL`,
        [pickSingleRole(username, roles), accountId],
      );
    }
  });
}
