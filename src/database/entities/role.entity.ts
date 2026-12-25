import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Role } from '../../shared/domain/enums';
import { AccountEntity } from './account.entity';

@Entity({ name: 'role' })
export class RoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: Role })
  name: Role;

  @OneToMany(() => AccountEntity, (account) => account.role)
  accountList: AccountEntity[];
}
