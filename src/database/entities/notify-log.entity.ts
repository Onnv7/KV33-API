import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('notify_log')
@Index(['channel', 'at'])
export class NotifyLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  channel: 'zalo';

  @Column({ type: 'datetime', precision: 3 })
  at: Date;

  @Column({ type: 'uuid', nullable: true })
  accountId: string | null;

  @ManyToOne(() => AccountEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'accountId' })
  account: AccountEntity | null;

  @Column({ length: 32 })
  kind: string;

  @Column()
  ok: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  error: string | null;

  @Column({ length: 200 })
  preview: string;
}
