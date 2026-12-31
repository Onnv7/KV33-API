import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus, Role } from '../../../shared/domain/enums';

export class GetProfileResponseData {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty()
  mustChangePassword: boolean;

  @ApiProperty({ enum: Role, nullable: true })
  role: Role | null;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email: string | null;

  @ApiProperty({ type: String, nullable: true })
  phoneNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  rank: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  birthDate: Date | string | null;

  @ApiProperty({ enum: AccountStatus })
  status: AccountStatus;
}
