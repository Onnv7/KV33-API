import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus, Role } from '../../../shared/domain/enums';

class AccountResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ enum: Role, nullable: true })
  role: Role | null;

  @ApiProperty({ type: String, nullable: true })
  firstName: string | null;

  @ApiProperty({ type: String, nullable: true })
  lastName: string | null;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email: string | null;

  @ApiProperty({ type: String, nullable: true })
  phoneNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  rank: string | null;

  @ApiProperty({ enum: AccountStatus })
  status: AccountStatus;

  @ApiProperty()
  createdAt: Date;
}

export class GetAllAccountsResponseData {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [AccountResponse] })
  accountList: AccountResponse[];
}

export class GetAccountByIdResponseData extends AccountResponse {
  @ApiProperty({ type: String, format: 'date', nullable: true })
  birthDate: Date | string | null;
}
