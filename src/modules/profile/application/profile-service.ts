import { Injectable } from '@nestjs/common';
import { ProfileRepository } from '../infrastructure/profile.repository';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { GetProfileResponseData } from '../presentation/profile.response';
import { UpdateProfileDto } from '../presentation/profile.request';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';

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
