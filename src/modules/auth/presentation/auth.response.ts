import { ApiProperty } from '@nestjs/swagger';

export class LoginAccountResponseData {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  accountId: string;

  @ApiProperty()
  mustChangePassword: boolean;
}

export class RefreshTokenResponseData {
  @ApiProperty()
  accessToken: string;
}
