import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';

export type UserContextType = {
  id: string;
  username: string;
  roles: string[];
};

type AuthContextType = {
  user?: UserContextType;
};

@Injectable()
export class AuthContextProvider {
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
}
