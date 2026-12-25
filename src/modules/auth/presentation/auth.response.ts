import { ApiProperty } from '@nestjs/swagger';

export class LoginAccountResponseData {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  accountId: string;
}

export class RefreshTokenResponseData {
  @ApiProperty()
  accessToken: string;
}
