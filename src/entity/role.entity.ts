import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Role } from '../common/constant/enum.constant';
import { AccountEntity } from './account.entity';

@Entity({ name: 'role' })
export class RoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: Role })
  name: Role;

  @ManyToMany(() => AccountEntity, (account) => account.roles)
  accountList: AccountEntity[];
}
