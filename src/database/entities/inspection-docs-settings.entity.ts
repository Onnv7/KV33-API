import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { FieldValues } from '../../modules/inspection-docs/domain/inspection-docs';

@Entity('inspection_docs_settings')
export class InspectionDocsSettingsEntity {
  @PrimaryColumn({ type: 'tinyint' })
  id: number;

  @Column({ type: 'json', nullable: true })
  values: Partial<FieldValues> | null;

  @Column({ name: 'thong_bao', type: 'longblob', nullable: true })
  thongBao: Buffer | null;

  @Column({
    name: 'thong_bao_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  thongBaoName: string | null;

  @Column({
    name: 'thong_bao_uploaded_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  thongBaoUploadedAt: Date | null;

  @Column({ name: 'danh_sach', type: 'longblob', nullable: true })
  danhSach: Buffer | null;

  @Column({
    name: 'danh_sach_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  danhSachName: string | null;

  @Column({
    name: 'danh_sach_uploaded_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  danhSachUploadedAt: Date | null;

  @Column({ name: 'quyet_dinh', type: 'longblob', nullable: true })
  quyetDinh: Buffer | null;

  @Column({
    name: 'quyet_dinh_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  quyetDinhName: string | null;

  @Column({
    name: 'quyet_dinh_uploaded_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  quyetDinhUploadedAt: Date | null;
}
