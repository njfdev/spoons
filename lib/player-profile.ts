import { halls } from '@/app/api/auth/[...nextauth]/halls';
import { GameError } from './game-rules';

export interface AccountUpdate {
  nickname: string;
  firstName: string;
  lastName: string;
  phone: string;
  grade: string;
  hallId: string;
}

export function playerProfile(data: Record<string, unknown>): AccountUpdate {
  function field(key: string, length: number) {
    const value = data[key];
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.trim().length > length
    ) {
      throw new GameError(`Enter a valid ${key}.`);
    }
    return value.trim();
  }

  const grade = field('grade', 1);
  const hallId = field('hallId', 16);
  if (!['J', 'S'].includes(grade)) throw new GameError('Select a valid grade.');
  if (!halls.some(({ value }) => value === hallId))
    throw new GameError('Select a valid hall.');
  return {
    nickname: field('nickname', 40),
    firstName: field('firstName', 60),
    lastName: field('lastName', 60),
    phone: field('phone', 24),
    grade,
    hallId,
  };
}
