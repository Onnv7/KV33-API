import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { Role } from '../../../shared/domain/enums';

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

  @ApiProperty({ enum: Role, example: Role.INSPECTION_OFFICER })
  @IsEnum(Role)
  role: Role;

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
