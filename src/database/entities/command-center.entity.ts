import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { FacilityEntity } from './facility.entity';

@Entity('command_center')
export class CommandCenterEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', type: 'varchar', unique: true, nullable: true })
  code: string | null;

  @Column({
    name: 'is_db_declared',
    type: 'boolean',
    nullable: true,
    select: false,
  })
  legacyIsDbDeclared?: boolean | null;

  @Column({
    name: 'is_transmission_commitment',
    type: 'boolean',
    nullable: true,
    select: false,
  })
  legacyIsTransmissionCommitted?: boolean | null;

  @Column({
    name: 'has_installed_transmission',
    type: 'boolean',
    nullable: true,
    select: false,
  })
  legacyHasInstalledTransmission?: boolean | null;

  @OneToOne(() => FacilityEntity, (facility) => facility.commandCenter, {
    onDelete: 'CASCADE',
  })
  facility: FacilityEntity;
}
