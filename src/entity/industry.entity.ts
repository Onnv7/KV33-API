import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { FieldEntity } from './field.entity';
import { FacilityEntity } from './facility.entity';

@Entity('industry')
export class IndustryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true, length: 7 })
  code: string;

  @Column({ name: 'name', unique: true })
  name: string;

  @ManyToOne(() => FieldEntity, (field) => field.id)
  @JoinColumn({ name: 'field_id' })
  field: FieldEntity;

  @Column({ name: 'is_deleted', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => FacilityEntity, (facility) => facility.industry)
  facilityList: FacilityEntity[];
}
