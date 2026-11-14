import { DataSource, Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { AccountEntity } from '../entity/account.entity';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class AccountRepository extends Repository<AccountEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(AccountEntity, dataSource.createEntityManager());
  }
}
