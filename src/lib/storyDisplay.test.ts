import { describe, expect, it } from 'vitest';
import type { StoryGroup } from '@/types';
import { formatActiveStoriesCount, formatMyStoriesCount, formatStoryAge, formatStoryTimeLeft, getStoryGroupTimes, splitStoryGroupsBySeen } from './storyDisplay';

const group = (ids: string[], createdAt = '2026-12-01T08:00:00.000Z', expiresAt = '2026-12-02T08:00:00.000Z'): StoryGroup => ({
  user_id: 'user-1', profile: { id: 'user-1', nickname: 'Ana' } as StoryGroup['profile'],
  stories: ids.map((id) => ({ id, user_id: 'user-1', created_at: createdAt, expires_at: expiresAt } as StoryGroup['stories'][number])),
  has_unseen: true, is_own: false,
});

describe('story display helpers', () => {
  it('formats age and remaining hours with sensible rounding', () => {
    const now = Date.parse('2026-12-01T10:00:00.000Z');
    expect(formatStoryAge('2026-12-01T09:30:00.000Z', now)).toBe('há menos de 1 h');
    expect(formatStoryAge('2026-12-01T08:00:00.000Z', now)).toBe('há 2 h');
    expect(formatStoryTimeLeft('2026-12-01T14:01:00.000Z', now)).toBe('expira em 5 h');
  });

  it('pluralizes the active count', () => {
    expect(formatActiveStoriesCount(0)).toBe('0 ativas, desaparecem em 24 h');
    expect(formatActiveStoriesCount(1)).toBe('1 ativa, desaparece em 24 h');
  });

  it('pluralizes the count on my stories card', () => {
    expect(formatMyStoriesCount(0)).toBe('0 ativas');
    expect(formatMyStoriesCount(1)).toBe('1 ativa');
    expect(formatMyStoriesCount(2)).toBe('2 ativas');
  });

  it('uses newest creation and nearest expiry for each group', () => {
    const stories = group(['a', 'b']);
    stories.stories[1].created_at = '2026-12-01T09:00:00.000Z';
    stories.stories[1].expires_at = '2026-12-01T15:00:00.000Z';
    expect(getStoryGroupTimes(stories, Date.parse('2026-12-01T10:00:00.000Z'))).toEqual({ age: 'há 1 h', timeLeft: 'expira em 5 h' });
  });

  it('marks a group seen only when all its stories have been seen', () => {
    const groups = [group(['a']), group(['b', 'c'])];
    expect(splitStoryGroupsBySeen(groups, new Set(['a', 'b']))).toEqual({ unseen: [groups[1]], seen: [groups[0]] });
  });
});
