import type { ProfileUpdate } from '../application/profile-port';

export function profileContactColumns({
  email,
  phoneNumber,
  birthDate,
}: ProfileUpdate) {
  return {
    email,
    phoneNumber,
    birthDate:
      birthDate === null || birthDate === undefined
        ? birthDate
        : new Date(`${birthDate}T00:00:00`),
  };
}
