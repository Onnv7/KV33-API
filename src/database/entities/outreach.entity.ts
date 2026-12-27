import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { CustomValues } from '../../modules/table-column/domain/table-column';
import { AccountEntity } from './account.entity';
import { FacilityEntity } from './facility.entity';

@Entity('outreach')
export class OutreachEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date' })
  day: string;

  @Column({ name: 'officer_id', type: 'varchar', length: 36, nullable: true })
  officerId: string | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'officer_id' })
  officer: AccountEntity | null;

  @Column({ name: 'facility_id', type: 'varchar', length: 36, nullable: true })
  facilityId: string | null;

  @ManyToOne(() => FacilityEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity | null;

  @Column({ name: 'organisation_name', type: 'varchar', length: 255 })
  organisationName: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ward: string | null;

  @Column({ name: 'custom_values', type: 'json', nullable: true })
  customValues: CustomValues | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy: AccountEntity | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
