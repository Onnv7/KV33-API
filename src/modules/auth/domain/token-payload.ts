import { Role } from '../../../shared/domain/enums';

export type PayloadToken = {
  id: string;
  username: string;
  role: Role | null;
};

export type RefreshPayload = PayloadToken & {
  remember?: boolean;
  exp: number;
};

export const REMEMBER_LOGIN_SECONDS = 30 * 24 * 60 * 60;
