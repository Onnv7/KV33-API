import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';

class AccountResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ enum: Role, nullable: true })
  role: Role | null;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  createdAt: Date;
}

export class GetAllAccountsResponseData {
  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [AccountResponse] })
  accountList: AccountResponse[];
}

export class GetAccountByIdResponseData {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ enum: Role, nullable: true })
  role: Role | null;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  phoneNumber: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  birthDate: Date;

  @ApiProperty()
  status: string;

  @ApiProperty()
  createdAt: Date;
}
