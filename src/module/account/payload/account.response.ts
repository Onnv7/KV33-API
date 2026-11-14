import { ApiProperty } from '@nestjs/swagger';
import { AccountEntity } from '../../../entity/account.entity';

export class AccountResponse {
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

  fromAccountEntity(accountEntity: AccountEntity) {
    this.id = accountEntity.id;
    this.username = accountEntity.username;
    this.roles = accountEntity.roles?.map((role) => role.name);
    this.firstName = accountEntity.profile.firstName;
    this.lastName = accountEntity.profile.lastName;
    this.createdAt = accountEntity.createdAt;
  }
}

export class GetAllAccountsResponseData {
  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [AccountResponse] })
  accountList: AccountResponse[];

  static fromAccountEntityList(accountEntityList: AccountEntity[]) {
    return accountEntityList.map((accountEntity) => {
      const accountResponse = new AccountResponse();
      accountResponse.fromAccountEntity(accountEntity);
      return accountResponse;
    });
  }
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

  static async fromAccountEntity(
    accountEntity: AccountEntity,
  ): Promise<GetAccountByIdResponseData> {
    return {
      id: accountEntity.id,
      username: accountEntity.username,
      roles: accountEntity.roles?.map((role) => role.name),
      firstName: accountEntity.profile.firstName,
      lastName: accountEntity.profile.lastName,
      phoneNumber: accountEntity.profile.phoneNumber,
      email: accountEntity.profile.email,
      birthDate: accountEntity.profile.birthDate,
      status: accountEntity.status,
      createdAt: accountEntity.createdAt,
    };
  }
}
