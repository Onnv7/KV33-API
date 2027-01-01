import { validateImportRow } from './account-import-validation';
import { Injectable } from '@nestjs/common';
import { Not, QueryFailedError, type EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import {
  AccountImportError,
  type ImportAccountRow,
} from '../application/account-import';
import { PRIMARY_ADMIN_USERNAME } from '../domain/primary-admin';
import { Brackets } from 'typeorm';
import { ProfileEntity } from '../../../database/entities/profile.entity';
import { RoleEntity } from '../../../database/entities/role.entity';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import { profileContactColumns } from '../../profile/infrastructure/profile-contact-columns';
import {
  AccountError,
  type AccountChange,
  type AccountFilters,
  type AccountStore,
} from '../application/account-port';
import {
  checkAdminProtection,
  checkUsernameChange,
} from '../domain/account-rules';
import { AccountRepository } from './account.repository';

@Injectable()
export class TypeOrmAccountStore implements AccountStore {
  constructor(private readonly accounts: AccountRepository) {}

  private async inspect(rows: ImportAccountRow[], manager: EntityManager) {
    const usernames = rows.map((row) =>
      typeof row.username === 'string' ? row.username.toLowerCase() : '',
    );
    const existing = usernames.filter(Boolean).length
      ? await manager
          .getRepository(AccountEntity)
          .createQueryBuilder('account')
          .leftJoinAndSelect('account.role', 'role')
          .leftJoinAndSelect('account.profile', 'profile')
          .where('LOWER(account.username) IN (:...usernames)', {
            usernames: usernames.filter(Boolean),
          })
          .getMany()
      : [];
    const counts = new Map<string, number>();
    usernames.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
    return rows.map((row, index) => {
      const target = existing.find(
        (account) => account.username.toLowerCase() === usernames[index],
      );
      const error =
        usernames[index] && (counts.get(usernames[index]) ?? 0) > 1
          ? 'Duplicate username'
          : validateImportRow(row, !target);
      return {
        row: index + 2,
        action: target ? ('update' as const) : ('create' as const),
        ...(error ? { error } : {}),
        target,
      };
    });
  }

  async checkImport(rows: ImportAccountRow[]) {
    const results = await this.inspect(rows, this.accounts.manager);
    return results.map(({ row, action, error }) => ({
      row,
      action,
      ...(error ? { error } : {}),
    }));
  }

  async importRows(
    actorId: string,
    rows: ImportAccountRow[],
    password: () => Promise<string>,
  ) {
    return this.accounts.manager.transaction(
      'SERIALIZABLE',
      async (manager) => {
        const accounts = manager.getRepository(AccountEntity);
        const activeAdmins = await accounts
          .createQueryBuilder('account')
          .innerJoin('account.role', 'role')
          .where('role.name = :role AND account.status = :status', {
            role: Role.ADMIN,
            status: AccountStatus.ACTIVE,
          })
          .orderBy('account.id', 'ASC')
          .setLock('pessimistic_write')
          .getMany();
        const checks = await this.inspect(rows, manager);
        const errors = checks
          .filter((item) => item.error)
          .map(({ row, error }) => ({ row, message: error }));
        if (errors.length) throw new AccountImportError(errors);
        const profiles = manager.getRepository(ProfileEntity);
        let adminCount = activeAdmins.length;
        let created = 0;
        let updated = 0;
        for (const [index, row] of rows.entries()) {
          const target = checks[index].target;
          const { username, role, ...profile } = row;
          if (!target) {
            const entityRole = await manager.findOneByOrFail(RoleEntity, {
              name: role,
            });
            const entityProfile = profiles.create({
              ...profile,
              ...profileContactColumns(profile),
            });
            await accounts.save(
              accounts.create({
                username,
                password: await password(),
                role: entityRole,
                profile: entityProfile,
                status: AccountStatus.ACTIVE,
                mustChangePassword: true,
              }),
            );
            if (role === Role.ADMIN) adminCount++;
            created++;
            continue;
          }
          const protectedAccount =
            target.id === actorId ||
            target.username.toLowerCase() ===
              PRIMARY_ADMIN_USERNAME.toLowerCase();
          const newRole = protectedAccount
            ? target.role?.name
            : (role ?? target.role?.name);
          const newStatus = target.status;
          const wasAdmin =
            target.role?.name === Role.ADMIN &&
            target.status === AccountStatus.ACTIVE;
          const isAdmin =
            newRole === Role.ADMIN && newStatus === AccountStatus.ACTIVE;
          if (wasAdmin && !isAdmin && adminCount === 1)
            throw new AccountImportError([
              {
                row: index + 2,
                message: 'At least one active administrator is required',
              },
            ]);
          adminCount += Number(isAdmin) - Number(wasAdmin);
          if (target.profile) {
            await profiles.update(target.profile.id, {
              ...profile,
              ...profileContactColumns(profile),
            });
          } else {
            target.profile = await profiles.save(
              profiles.create({
                firstName: '',
                lastName: '',
                ...profile,
                ...profileContactColumns(profile),
              }),
            );
          }
          if (newRole && newRole !== target.role?.name)
            target.role = await manager.findOneByOrFail(RoleEntity, {
              name: newRole,
            });
          target.status = newStatus;
          await accounts.save(target);
          updated++;
        }
        return { created, updated };
      },
    );
  }

  page(skip: number, take: number, { keyword, role, status }: AccountFilters) {
    const query = this.accounts
      .createQueryBuilder('account')
      .leftJoinAndSelect('account.role', 'role')
      .leftJoinAndSelect('account.profile', 'profile')
      .orderBy('account.createdAt', 'DESC')
      .addOrderBy('account.id', 'DESC')
      .skip(skip)
      .take(take);

    if (role) query.andWhere('role.name = :role', { role });
    if (status) query.andWhere('account.status = :status', { status });
    if (keyword) {
      const pattern = `%${keyword.replace(/[!%_]/g, '!$&')}%`;
      query.andWhere(
        new Brackets((where) => {
          where
            .where("account.username LIKE :pattern ESCAPE '!'")
            .orWhere(
              "CONCAT(profile.lastName, ' ', profile.firstName) LIKE :pattern ESCAPE '!'",
            )
            .orWhere("profile.email LIKE :pattern ESCAPE '!'")
            .orWhere("profile.phoneNumber LIKE :pattern ESCAPE '!'");
        }),
        { pattern },
      );
    }

    return query.getManyAndCount();
  }

  byId(id: string) {
    return this.accounts.findOne({
      where: { id },
      relations: { role: true, profile: true },
    });
  }

  async change(actorId: string, id: string, change: AccountChange) {
    try {
      await this.applyChange(actorId, id, change);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === 'ER_DUP_ENTRY'
      )
        throw new AccountError('usernameTaken');
      throw error;
    }
  }

  private async applyChange(
    actorId: string,
    id: string,
    change: AccountChange,
  ) {
    await this.accounts.manager.transaction(
      'READ COMMITTED',
      async (manager) => {
        const accounts = manager.getRepository(this.accounts.target);
        const activeAdminsQuery = accounts.createQueryBuilder('account');
        const adminRoles = activeAdminsQuery
          .subQuery()
          .select('role.id')
          .from(RoleEntity, 'role')
          .where('role.name = :adminRole')
          .getQuery();
        const activeAdmins = await activeAdminsQuery
          .select('account.id')
          .where('account.status = :activeStatus', {
            activeStatus: AccountStatus.ACTIVE,
          })
          .andWhere(`account.role IN ${adminRoles}`, { adminRole: Role.ADMIN })
          .orderBy('account.id', 'ASC')
          .setLock('pessimistic_write')
          .getMany();

        const target = await accounts.findOne({
          where: { id },
          relations: { role: true, profile: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!target) throw new AccountError('missing');

        const otherActiveAdmins = activeAdmins.filter(
          (admin) => admin.id !== target.id,
        ).length;
        const failure = checkAdminProtection(
          actorId,
          { ...target, role: target.role?.name ?? null },
          change,
          otherActiveAdmins,
        );
        if (failure) throw new AccountError(failure);

        const username =
          change.username === undefined || change.username === target.username
            ? undefined
            : change.username;
        if (username !== undefined) {
          const usernameFailure = checkUsernameChange(target, username);
          if (usernameFailure) throw new AccountError(usernameFailure);
          const taken = await accounts.exists({
            where: { username, id: Not(target.id) },
          });
          if (taken) throw new AccountError('usernameTaken');
        }

        const profiles = manager.getRepository(ProfileEntity);
        let newProfile: ProfileEntity | undefined;
        if (change.profile) {
          const fields = {
            firstName: change.profile.firstName,
            lastName: change.profile.lastName,
            ...profileContactColumns(change.profile),
          };
          if (target.profile) {
            await profiles.update(target.profile.id, fields);
          } else {
            newProfile = await profiles.save(profiles.create(fields));
          }
        }

        const role =
          change.role === undefined || change.role === target.role?.name
            ? undefined
            : await manager.findOneByOrFail(RoleEntity, { name: change.role });

        if (change.status !== undefined || role || newProfile || username) {
          await accounts.update(target.id, {
            status: change.status,
            role,
            profile: newProfile,
            username,
          });
        }
      },
    );
  }
}
