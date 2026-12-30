import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import {
  DEFAULT_PASSWORD_ACCOUNT_ENV,
  SALT_ROUNDS_ENV,
} from '../../../config/env.constant';
import type { Passwords } from '../application/auth-port';
@Injectable()
export class BcryptPasswords implements Passwords {
  constructor(private readonly config: ConfigService) {}
  hash(value: string) {
    return bcrypt.hash(value, this.rounds());
  }
  compare(value: string, hash: string) {
    return bcrypt.compare(value, hash);
  }
  private rounds() {
    return Number(this.config.getOrThrow<number>(SALT_ROUNDS_ENV));
  }
  hashDefault() {
    const rounds = this.rounds();
    return bcrypt.hash(
      this.config.getOrThrow<string>(DEFAULT_PASSWORD_ACCOUNT_ENV),
      rounds,
    );
  }
  isDefault(password: string) {
    return (
      password === this.config.getOrThrow<string>(DEFAULT_PASSWORD_ACCOUNT_ENV)
    );
  }
}
