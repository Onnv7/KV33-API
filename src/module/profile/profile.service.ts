import { Injectable } from '@nestjs/common';
import { ProfileRepository } from '../../repository/profile.repository';
import { AuthContextProvider } from '../../provider/auth-context.provider';
import { GetProfileResponseData } from './payload/profile.response';
import { UpdateProfileDto } from './payload/profile.request';
import { AppError } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';

@Injectable()
export class ProfileService {
  constructor(
    private readonly profileRepository: ProfileRepository,
    private readonly authContextProvider: AuthContextProvider,
  ) {}
  async getProfile(accountId: string): Promise<GetProfileResponseData> {
    this.authContextProvider.checkCurrentUser(accountId);

    const profile = await this.profileRepository.findOne({
      where: { account: { id: accountId } },
      relations: { account: { roles: true } },
    });
    if (!profile) {
      throw new AppError(ErrorResponseData.OWNER_PROFILE_NOT_FOUND);
    }
    return GetProfileResponseData.fromProfileEntity(profile);
  }

  async updateProfile(
    profileId: string,
    body: UpdateProfileDto,
  ): Promise<void> {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId },
      relations: { account: true },
    });
    this.authContextProvider.checkCurrentUser(profile.account.id);

    await this.profileRepository.save({ ...profile, ...body });
  }
}
