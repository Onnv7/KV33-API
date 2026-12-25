import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { AppError } from '../http/response.model';
import { ErrorResponseData } from '../http/constants/response.constant';
import { AccountRepository } from '../../modules/account/infrastructure/account.repository';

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

  private readonly requests = new AsyncLocalStorage<AuthContextType>();
  // Used only outside a request, such as when seeding data at startup.
  private readonly fallback: AuthContextType = {};

  private get authContext(): AuthContextType {
    return this.requests.getStore() ?? this.fallback;
  }

  runRequest(next: () => void) {
    this.requests.run({}, next);
  }

  setAuthContext(authContext: AuthContextType) {
    this.authContext.user = authContext.user;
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
