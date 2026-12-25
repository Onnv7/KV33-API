import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ProfileEntity } from './profile.entity';
import { AccountStatus } from '../../shared/domain/enums';
import { RoleEntity } from './role.entity';
import { FacilityEntity } from './facility.entity';
import { ManagementHistoryEntity } from './management-history.entity';
import { InspectionEntity } from './inspection.entity';
import { PenaltyEntity } from './penalty.entity';

@Entity({ name: 'account' })
export class AccountEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  username: string;

  @ManyToOne(() => RoleEntity, (role) => role.accountList, { nullable: true })
  @JoinColumn({ name: 'role_id' })
  role: RoleEntity | null;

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
  facilityList: FacilityEntity[];

  @OneToMany(
    () => ManagementHistoryEntity,
    (managementHistory) => managementHistory.account,
  )
  managementHistoryList: ManagementHistoryEntity[];

  @OneToMany(() => InspectionEntity, (inspection) => inspection.account)
  inspectionList: InspectionEntity[];

  @OneToMany(() => PenaltyEntity, (penalty) => penalty.account)
  penaltyList: PenaltyEntity[];
}
