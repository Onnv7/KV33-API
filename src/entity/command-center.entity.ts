import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { FacilityEntity } from './facility.entity';
import { DatabaseDeclarationStatus } from '../common/constant/enum.constant';

@Entity('command_center')
export class CommandCenterEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true, nullable: true })
  code: string;

  @Column({ name: 'is_db_declared', nullable: true })
  isDbDeclared: boolean;

  @Column({ name: 'is_transmission_commitment', nullable: true })
  isTransmissionCommitted: boolean;

  @Column({ name: 'has_installed_transmission', nullable: true })
  hasInstalledTransmission: boolean;

  @OneToOne(() => FacilityEntity, (facility) => facility.commandCenter, {
    onDelete: 'CASCADE',
  })
  facility: FacilityEntity;
}
