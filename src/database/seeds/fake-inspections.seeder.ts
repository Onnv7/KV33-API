import { AccountRepository } from '../../modules/account/infrastructure/account.repository';

import { InspectionType } from '../../shared/domain/enums';

import { InspectionRepository } from '../../modules/inspection/infrastructure/inspection.repository';
import { AccountEntity } from '../entities/account.entity';
import { FacilityEntity } from '../entities/facility.entity';

export async function seedInspectionSchedule(
  accountRepository: AccountRepository,
  inspectionRepository: InspectionRepository,
) {
  const accounts = await accountRepository.find({
    relations: {
      facilityList: true,
    },
  });

  const eligibleAccounts = accounts.filter(
    (account) => account.facilityList?.length,
  );

  if (!eligibleAccounts.length) {
    return;
  }

  const targetAccount = eligibleAccounts.find(
    (account) => account.username === 'nva6112002',
  );

  if (targetAccount) {
    await createRandomInspections(targetAccount, 50);
  }

  // Distribute additional inspections among the other accounts.
  const otherAccounts = eligibleAccounts.filter(
    (account) => account.username !== 'nva6112002',
  );

  if (otherAccounts.length) {
    await createRandomInspectionsFromAccounts(otherAccounts, 100);
  }
  async function createRandomInspections(
    account: AccountEntity,
    count: number,
  ): Promise<void> {
    for (let i = 0; i < count; i++) {
      const facility =
        account.facilityList[
          Math.floor(Math.random() * account.facilityList.length)
        ];

      await createRandomInspection(account, facility);
    }
  }

  async function createRandomInspectionsFromAccounts(
    accounts: AccountEntity[],
    count: number,
  ): Promise<void> {
    for (let i = 0; i < count; i++) {
      const account = accounts[Math.floor(Math.random() * accounts.length)];
      const facility =
        account.facilityList[
          Math.floor(Math.random() * account.facilityList.length)
        ];

      await createRandomInspection(account, facility);
    }
  }

  async function createRandomInspection(
    account: AccountEntity,
    facility: FacilityEntity,
  ): Promise<void> {
    const rescheduleCount = Math.random() < 0.5 ? 1 : 2;

    const inspectionRescheduleList = Array.from(
      { length: rescheduleCount },
      () => ({
        date: randomDateWithinDays(40),
      }),
    );

    const latestInspectionDate = new Date(
      Math.max(
        ...inspectionRescheduleList.map((reschedule) =>
          reschedule.date.getTime(),
        ),
      ),
    );

    const reportedAt =
      Math.random() < 0.5 ? null : randomDateAfter(latestInspectionDate);

    await inspectionRepository.save({
      account,
      facility,
      type: InspectionType.PERIODIC,
      reportedAt,
      inspectionRescheduleList,
    });
  }

  function randomDateWithinDays(days: number): Date {
    const now = new Date();
    const rangeInMs = days * 24 * 60 * 60 * 1000;
    const offsetInMs = (Math.random() * 2 - 1) * rangeInMs;

    return new Date(now.getTime() + offsetInMs);
  }

  function randomDateAfter(date: Date): Date {
    const daysAfter = Math.floor(Math.random() * 30) + 1;
    return new Date(date.getTime() + daysAfter * 24 * 60 * 60 * 1000);
  }
}
