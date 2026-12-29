import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('notify_link_code')
@Unique(['channel', 'accountId'])
export class NotifyLinkCodeEntity {
  @PrimaryColumn({ type: 'char', length: 6 })
  code: string;

  @Column({ type: 'uuid' })
  accountId: string;

  @ManyToOne(() => AccountEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account: AccountEntity;

  @Column({ type: 'varchar', length: 16 })
  channel: 'zalo';

  @Index()
  @Column({ type: 'datetime', precision: 3 })
  expiresAt: Date;
}
