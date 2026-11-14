import { ApiProperty } from '@nestjs/swagger';
import { ProfileEntity } from '../../../entity/profile.entity';
import { Role } from '../../../common/constant/enum.constant';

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
