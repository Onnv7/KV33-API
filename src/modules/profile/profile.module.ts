import { AuthContextProvider } from '../../shared/auth-context/auth-context.provider';
import { TypeOrmProfileStore } from './infrastructure/typeorm-profile-store';
import { Module } from '@nestjs/common';
import { ProfileController } from './presentation/profile.controller';
import { ProfileService } from './application/profile-service';

@Module({
  controllers: [ProfileController],
  providers: [
    TypeOrmProfileStore,
    {
      provide: ProfileService,
      inject: [TypeOrmProfileStore, AuthContextProvider],
      useFactory: (store: TypeOrmProfileStore, context: AuthContextProvider) =>
        new ProfileService(store, () => context.getAuthContext().user?.id),
    },
  ],
})
export class ProfileModule {}
