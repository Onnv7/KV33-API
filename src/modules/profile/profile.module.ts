import { Module } from '@nestjs/common';
import { ProfileController } from './presentation/profile.controller';
import { ProfileService } from './application/profile-service';

@Module({
  controllers: [ProfileController],
  providers: [ProfileService]
})
export class ProfileModule {}
