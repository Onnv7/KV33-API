declare module 'passport-jwt' {
  type Extractor = (request: import('express').Request) => string | null;
  export const ExtractJwt: { fromAuthHeaderAsBearerToken(): Extractor };
  export class Strategy {
    constructor(
      options: {
        jwtFromRequest: Extractor;
        ignoreExpiration: boolean;
        secretOrKey: string;
      },
      verify: (
        payload: unknown,
        done: (error: unknown, user?: unknown) => void,
      ) => void,
    );
  }
}
