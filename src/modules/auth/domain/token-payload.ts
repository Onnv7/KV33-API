import { Role } from '../../../shared/domain/enums';

export type PayloadToken = {
  id: string;
  username: string;
  role: Role | null;
};
