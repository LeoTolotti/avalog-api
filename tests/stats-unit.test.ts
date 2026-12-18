import { describe, expect, it } from 'vitest';
import { computeStats, isWin, type Participation } from '../src/lib/stats.js';

const game = (
  role: Participation['role'],
  faction: Participation['faction'],
  result: Participation['result'],
): Participation => ({ role, faction, result });

describe('isWin', () => {
  it('matches the faction with the result', () => {
    expect(isWin('GOOD', 'GOOD_WIN')).toBe(true);
    expect(isWin('EVIL', 'EVIL_WIN')).toBe(true);
    expect(isWin('GOOD', 'EVIL_WIN')).toBe(false);
    expect(isWin('EVIL', 'GOOD_WIN')).toBe(false);
  });
});

describe('computeStats', () => {
  it('returns zeros and no roles without games', () => {
    expect(computeStats([])).toEqual({
      totalGames: 0,
      wins: 0,
      goodWins: 0,
      evilWins: 0,
      mostPlayedRole: null,
      bestRole: null,
    });
  });

  it('counts wins per faction and picks the roles', () => {
    const stats = computeStats([
      game('MERLIN', 'GOOD', 'GOOD_WIN'),
      game('MERLIN', 'GOOD', 'EVIL_WIN'),
      game('MERLIN', 'GOOD', 'EVIL_WIN'),
      game('ASSASSIN', 'EVIL', 'EVIL_WIN'),
    ]);

    expect(stats).toMatchObject({
      totalGames: 4,
      wins: 2,
      goodWins: 1,
      evilWins: 1,
    });
    expect(stats.mostPlayedRole).toBe('MERLIN'); // 3 games
    expect(stats.bestRole).toBe('ASSASSIN'); // 100% vs 33%
  });

  it('breaks ties by wins for most played and by games for best role', () => {
    const stats = computeStats([
      game('PERCIVAL', 'GOOD', 'GOOD_WIN'),
      game('PERCIVAL', 'GOOD', 'GOOD_WIN'),
      game('MORGANA', 'EVIL', 'GOOD_WIN'),
      game('MORGANA', 'EVIL', 'GOOD_WIN'),
      game('OBERON', 'EVIL', 'EVIL_WIN'),
    ]);

    expect(stats.mostPlayedRole).toBe('PERCIVAL'); // 2 games each, more wins
    expect(stats.bestRole).toBe('PERCIVAL'); // 100% each, more games
  });
});
