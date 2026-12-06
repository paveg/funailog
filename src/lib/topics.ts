// Every post belongs to one topic; the topic's emoji is the post's picture on
// list thumbnails and the OG card (vendored Twemoji, src/assets/emoji/).
// Ryota 2026-12-06: one emoji per topic, not one per post, so the lists look
// of a piece. Add a topic here (and `bun run emoji:add`) before using it.

export const TOPICS = {
  infra: { emoji: '☸️', label: 'インフラ・運用' },
  backend: { emoji: '🧱', label: 'API・バックエンド' },
  frontend: { emoji: '⚛️', label: 'フロントエンド' },
  indie: { emoji: '📱', label: '個人開発' },
  devenv: { emoji: '🧰', label: '開発環境' },
  ai: { emoji: '🤖', label: 'AI' },
  desk: { emoji: '🖥️', label: 'デスク環境' },
  smarthome: { emoji: '🏠', label: 'スマートホーム・ネット' },
  gadgets: { emoji: '🎧', label: 'ガジェット' },
  life: { emoji: '🌱', label: '暮らし' },
  travel: { emoji: '✈️', label: '旅行' },
  car: { emoji: '🚗', label: 'クルマ' },
} as const satisfies Record<string, { emoji: string; label: string }>;

export type Topic = keyof typeof TOPICS;

export const TOPIC_IDS = Object.keys(TOPICS) as [Topic, ...Topic[]];

export const isTopic = (value: unknown): value is Topic =>
  typeof value === 'string' && Object.hasOwn(TOPICS, value);
