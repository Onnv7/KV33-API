import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';

export class GetProfileResponseData {
  @ApiProperty()
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  roles: Role[];

  @ApiProperty()
  email: string;

  @ApiProperty()
  phoneNumber: string;

  @ApiProperty()
  birthDate: Date;
}
