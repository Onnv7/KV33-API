import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import type { OfficerDirectory } from '../application/inspection-docs-ports';
import { officerNames } from '../domain/inspection-docs';

@Injectable()
export class TypeOrmOfficerDirectory implements OfficerDirectory {
  constructor(private readonly database: DataSource) {}

  async officer(id: string) {
    const account = await this.database.getRepository(AccountEntity).findOne({
      where: { id },
      relations: { profile: true },
      select: {
        id: true,
        profile: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
          rank: true,
        },
      },
    });
    if (!account) return null;
    return {
      id: account.id,
      rank: account.profile?.rank?.trim() || null,
      ...officerNames(account.profile?.firstName, account.profile?.lastName),
      phone: account.profile?.phoneNumber?.trim() || null,
    };
  }
}
