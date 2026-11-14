import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  OneToMany,
  OneToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ProfileEntity } from './profile.entity';
import { AccountStatus, Role } from '../common/constant/enum.constant';
import { RoleEntity } from './role.entity';
import { ref } from 'process';
import { FacilityEntity } from './facility.entity';
import { ManagementHistoryEntity } from './management-history.entity';

@Entity({ name: 'account' })
export class AccountEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  username: string;

  @ManyToMany(() => RoleEntity, (role) => role.accounts)
  @JoinTable({
    name: 'account_role',
    joinColumn: { name: 'account_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' },
  })
  roles: RoleEntity[];

  @Column({ name: 'password' })
  password: string;

  @OneToOne(() => ProfileEntity, (profile) => profile.account, {
    cascade: true,
  })
  @JoinColumn({ name: 'profile_id' })
  profile: ProfileEntity;

  @Column({ type: 'enum', enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => FacilityEntity, (facility) => facility.editedBy)
  facilities: FacilityEntity[];

  @OneToMany(
    () => ManagementHistoryEntity,
    (managementHistory) => managementHistory.account,
  )
  managementHistories: ManagementHistoryEntity[];
}
