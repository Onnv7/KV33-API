import { Injectable } from '@nestjs/common';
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
import { checkAdminProtection } from '../domain/account-rules';
import { AccountRepository } from './account.repository';

@Injectable()
export class TypeOrmAccountStore implements AccountStore {
  constructor(private readonly accounts: AccountRepository) {}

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

        if (change.status !== undefined || role || newProfile) {
          await accounts.update(target.id, {
            status: change.status,
            role,
            profile: newProfile,
          });
        }
      },
    );
  }
}
