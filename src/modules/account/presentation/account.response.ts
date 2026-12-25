import { ApiProperty } from '@nestjs/swagger';

class AccountResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ type: [String] })
  roles: string[];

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

  @ApiProperty()
  roles: string[];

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
