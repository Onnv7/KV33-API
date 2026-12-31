import type { ProfileUpdate } from '../application/profile-port';

export function profileContactColumns({
  email,
  phoneNumber,
  rank,
  birthDate,
}: ProfileUpdate) {
  return {
    email,
    phoneNumber,
    rank: typeof rank === 'string' ? rank.trim() || null : rank,
    birthDate:
      birthDate === null || birthDate === undefined
        ? birthDate
        : new Date(`${birthDate}T00:00:00`),
  };
}
