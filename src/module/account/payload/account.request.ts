import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus } from '../../../common/constant/enum.constant';
import { IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateAccountStatusDto {
  @ApiProperty({
    description: 'The new status of the account',
    example: AccountStatus.INACTIVE,
  })
  @IsEnum(AccountStatus)
  @IsNotEmpty()
  status: AccountStatus;
}
