// Reactions (#73): an emoji on your partner's answer or reply, once you've both answered. Grape
// comes first. All are from older emoji sets, so they show on Windows 10 and older phones too.

export const REACTIONS = [
  { emoji: '🍇', label: 'Grape' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '😂', label: 'Haha' },
  { emoji: '😮', label: 'Wow' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '🤗', label: 'Hug' },
] as const;

export type ReactionEmoji = (typeof REACTIONS)[number]['emoji'];

export const isReaction = (value: unknown): value is ReactionEmoji => REACTIONS.some((r) => r.emoji === value);

export const reactionLabel = (emoji: string) => REACTIONS.find((r) => r.emoji === emoji)?.label ?? emoji;
