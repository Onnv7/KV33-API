import { ApiProperty } from '@nestjs/swagger';
import { ProfileEntity } from '../../../database/entities/profile.entity';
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

  static fromProfileEntity(profile: ProfileEntity): GetProfileResponseData {
    return {
      id: profile.id,
      firstName: profile.firstName,
      lastName: profile.lastName,
      roles: profile.account.roles.map((role) => role.name),
      email: profile.email,
      phoneNumber: profile.phoneNumber,
      birthDate: profile.birthDate,
    };
  }
}
