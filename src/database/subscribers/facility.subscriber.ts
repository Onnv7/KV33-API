import {
  EventSubscriber,
  EntitySubscriberInterface,
  UpdateEvent,
  InsertEvent,
} from 'typeorm';
import { FacilityEntity } from '../entities/facility.entity';
import { AccountRepository } from '../../modules/account/infrastructure/account.repository';
import { AuthContextProvider } from '../../shared/auth-context/auth-context.provider';
import { ErrorResponseData } from '../../shared/http/constants/response.constant';
import { AppError } from '../../shared/http/response.model';

@EventSubscriber()
export class FacilitySubscriber implements EntitySubscriberInterface<FacilityEntity> {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly authContextProvider: AuthContextProvider,
  ) {}
  listenTo() {
    return FacilityEntity;
  }

  async beforeUpdate(event: UpdateEvent<FacilityEntity>) {
    const editorEntity = await this.getEditor();
    event.entity.editedBy = editorEntity;
  }

  async beforeInsert(event: InsertEvent<FacilityEntity>) {
    const editorEntity = await this.getEditor();
    event.entity.editedBy = editorEntity;
  }

  async getEditor() {
    const currentUser = this.authContextProvider.getAuthContext()?.user;
    if (!currentUser) {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }
    const accountEntity = await this.accountRepository.findOneBy({
      id: currentUser.id,
    });
    return accountEntity;
  }
}
