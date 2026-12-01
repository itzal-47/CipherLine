import type { Story, StoryGroup } from '@/types';

export function formatStoryAge(createdAt: string, now = Date.now()): string {
  const elapsedHours = Math.floor(Math.max(0, now - new Date(createdAt).getTime()) / 3_600_000);
  return elapsedHours < 1 ? 'há menos de 1 h' : `há ${elapsedHours} h`;
}

export function formatStoryTimeLeft(expiresAt: string, now = Date.now()): string {
  const remainingHours = Math.ceil(Math.max(0, new Date(expiresAt).getTime() - now) / 3_600_000);
  return `expira em ${remainingHours} h`;
}

export function formatActiveStoriesCount(count: number): string {
  return count === 1
    ? '1 ativa, desaparece em 24 h'
    : `${count} ativas, desaparecem em 24 h`;
}

export function formatMyStoriesCount(count: number): string {
  return `${count} ${count === 1 ? 'ativa' : 'ativas'}`;
}

export function getStoryGroupTimes(group: StoryGroup, now = Date.now()): { age: string; timeLeft: string } {
  const newestStory = group.stories.reduce((latest, story) =>
    new Date(story.created_at).getTime() > new Date(latest.created_at).getTime() ? story : latest,
  );
  const earliestExpiry = group.stories.reduce((earliest, story) =>
    new Date(story.expires_at).getTime() < new Date(earliest.expires_at).getTime() ? story : earliest,
  );
  return {
    age: formatStoryAge(newestStory.created_at, now),
    timeLeft: formatStoryTimeLeft(earliestExpiry.expires_at, now),
  };
}

export function splitStoryGroupsBySeen(groups: StoryGroup[], seenStoryIds: Set<string>): { unseen: StoryGroup[]; seen: StoryGroup[] } {
  const unseen: StoryGroup[] = [];
  const seen: StoryGroup[] = [];
  groups.forEach((group) => {
    if (group.stories.length > 0 && group.stories.every((story: Story) => seenStoryIds.has(story.id))) seen.push(group);
    else unseen.push(group);
  });
  return { unseen, seen };
}
