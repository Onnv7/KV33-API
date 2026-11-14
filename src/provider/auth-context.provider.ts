import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/model/response-api.model';
import { ErrorResponseData } from '../common/constant/response.constant';
import { AccountRepository } from '../repository/auth.repository';

export type UserContextType = {
  id: string;
  username: string;
  roles: string[];
};

export type AuthContextType = {
  user?: UserContextType;
};

@Injectable()
export class AuthContextProvider {
  constructor(private readonly accountRepository: AccountRepository) {}

  private authContext: AuthContextType = {};

  setAuthContext(authContext: AuthContextType) {
    this.authContext = authContext;
  }

  getAuthContext(): AuthContextType {
    return this.authContext;
  }

  checkCurrentUser(accountId: string): boolean {
    if (!!this.authContext.user && this.authContext.user.id !== accountId) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    } else if (!this.authContext.user) {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }
    return true;
  }

  async editedBy() {
    if (!this.authContext.user) {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }
    const accountEntity = await this.accountRepository.findOne({
      where: { id: this.authContext.user.id },
    });
    return accountEntity;
  }
}
