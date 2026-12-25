import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { IndustryEntity } from './industry.entity';

@Entity('field')
export class FieldEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true, length: 4 })
  code: string;

  @Column({ name: 'name', unique: true })
  name: string;

  @Column({ name: 'is_deleted', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => IndustryEntity, (industry) => industry.field)
  industryList: IndustryEntity[];
}
