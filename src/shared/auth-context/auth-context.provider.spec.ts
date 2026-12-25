import { setTimeout } from 'node:timers/promises';
import { AuthContextProvider } from './auth-context.provider';

describe('AuthContextProvider', () => {
  it('keeps the users of overlapping requests apart', async () => {
    const provider = new AuthContextProvider();
    const handle = (id: string, delay: number) =>
      new Promise<string | undefined>((resolve, reject) => {
        provider.runRequest(() => {
          const work = async () => {
            await setTimeout(1);
            provider.setAuthContext({ user: { id, username: id, role: null } });
            await setTimeout(delay);
            return provider.getAuthContext().user?.id;
          };
          work().then(resolve, reject);
        });
      });

    expect(
      await Promise.all([handle('first', 30), handle('second', 5)]),
    ).toEqual(['first', 'second']);
    expect(provider.getAuthContext().user).toBeUndefined();
  });
});
