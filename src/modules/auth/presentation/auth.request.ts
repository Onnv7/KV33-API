import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { UpdateAccountDto } from '../../account/presentation/account.request';

export class CreateAccountDto extends UpdateAccountDto {
  @ApiProperty({ example: 'nva6112002', minLength: 4, maxLength: 50 })
  @IsString()
  @Length(4, 50)
  @Matches(/^[a-zA-Z0-9._]+$/)
  username: string;

  @ApiProperty({ example: 'Đại úy', maxLength: 50 })
  @ValidateIf(() => true)
  @IsString({ message: 'Cấp bậc là bắt buộc' })
  @IsNotEmpty({ message: 'Cấp bậc là bắt buộc' })
  @MaxLength(50)
  rank: string = undefined;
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

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}

export class ChangePasswordDto {
  @ApiProperty({ example: '112233' })
  @IsString()
  @IsNotEmpty()
  oldPassword: string;

  @ApiProperty({
    example: 'newPassword123',
    minLength: 8,
    description: 'Must differ from the old password.',
  })
  @IsString()
  @MinLength(8)
  newPassword: string;
}
