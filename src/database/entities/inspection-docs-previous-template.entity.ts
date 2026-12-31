import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('inspection_docs_previous_templates')
export class InspectionDocsPreviousTemplateEntity {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  kind: string;

  @Column({ type: 'longblob', nullable: true })
  file: Buffer | null;

  @Column({ name: 'file_name', type: 'varchar', length: 255, nullable: true })
  fileName: string | null;

  @Column({
    name: 'uploaded_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  uploadedAt: Date | null;
}
