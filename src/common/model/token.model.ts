import { Role } from '../constant/enum.constant';

export type PayloadToken = {
  id: string;
  username: string;
  roles: Role[];
};
