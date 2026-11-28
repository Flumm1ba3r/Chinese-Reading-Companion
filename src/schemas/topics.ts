/** Topic categories used for story generation, filtering and variety tracking. */
export const TOPICS = [
  { id: 'food', label: 'Food & restaurants', chinese: '饮食' },
  { id: 'shopping', label: 'Shopping & services', chinese: '购物' },
  { id: 'travel', label: 'Travel & transport', chinese: '旅行' },
  { id: 'work-study', label: 'Work & study', chinese: '工作和学习' },
  { id: 'family-friends', label: 'Family & friends', chinese: '家人和朋友' },
  { id: 'health-routine', label: 'Health & daily routine', chinese: '健康和日常' },
  { id: 'hobbies', label: 'Hobbies & entertainment', chinese: '爱好' },
  { id: 'culture-social', label: 'Culture & social life', chinese: '文化和社交' },
  { id: 'problem-solving', label: 'Solving everyday problems', chinese: '解决问题' },
] as const;

export type TopicId = (typeof TOPICS)[number]['id'];

export const TOPIC_IDS = TOPICS.map((t) => t.id) as [TopicId, ...TopicId[]];

export function topicLabel(id: string): string {
  return TOPICS.find((t) => t.id === id)?.label ?? id;
}
