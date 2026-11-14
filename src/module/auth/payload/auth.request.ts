import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { Role } from '../../../common/constant/enum.constant';
import { RoleEntity } from '../../../entity/role.entity';

export class CreateAccountDto {
  @ApiProperty({ example: 'nva6112002' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: '112233' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: ['ADMIN_ROLE'] })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  roles: RoleEntity[];

  @ApiProperty({ example: 'An' })
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiProperty({ example: 'Nguyễn Văn' })
  @IsString()
  @IsNotEmpty()
  lastName: string;

  @ApiProperty({ example: '2002-12-06' })
  @IsString()
  birthDate: Date;

  @ApiProperty({ example: '0123456789' })
  @IsString()
  phoneNumber: string;

  @ApiProperty({ example: 'example@example.com' })
  @IsString()
  @IsNotEmpty()
  email: string;
}

export class LoginAccountDto {
  @ApiProperty({ example: 'nva6112002' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: '112233' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: '112233' })
  @IsString()
  @IsNotEmpty()
  oldPassword: string;

  @ApiProperty({ example: '445566' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  newPassword: string;
}
