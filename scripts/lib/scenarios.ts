import type { TopicId } from '../../src/schemas/topics';

/**
 * Concrete starting situations per topic. One is picked at random (avoiding recently used ones) and given
 * to the model, so stories on the same topic do not all fall back to the most obvious plot.
 */
export const SCENARIOS: Record<TopicId, string[]> = {
  food: [
    'trying to cook a dish from a parent’s recipe for the first time',
    'ordering in a restaurant where the menu has no pictures',
    'a friend who is a vegetarian comes to dinner',
    'buying breakfast from a street stall before work',
    'a hotpot evening with colleagues and a dish nobody ordered',
    'baking a birthday cake that does not turn out as planned',
    'learning to make dumplings with a neighbour',
    'a new noodle shop opens and everyone queues',
  ],
  shopping: [
    'bargaining for a gift at a busy market',
    'buying shoes that turn out to be the wrong size',
    'choosing a present for a grandparent’s birthday',
    'a supermarket offer that is not what it seems',
    'buying fruit and comparing prices at two shops',
    'looking for a winter coat with a friend who has very different taste',
    'paying with a phone when the signal is weak',
    'returning a shirt without the receipt',
  ],
  travel: [
    'missing the last bus and finding another way home',
    'asking for directions in a city where people speak a strong dialect',
    'a high-speed train trip with a talkative stranger',
    'a hotel room that is not the one that was booked',
    'getting lost on a mountain hiking path',
    'a taxi driver who recommends a local restaurant',
    'a delayed flight and an unexpected night at the airport',
    'visiting a famous sight on a public holiday with huge crowds',
  ],
  'work-study': [
    'the first day at a new job and forgetting a colleague’s name',
    'preparing a presentation the night before',
    'a group project where one member does nothing',
    'studying for an exam with a friend who keeps getting distracted',
    'a job interview that starts badly but ends well',
    'a teacher gives an unexpected test',
    'working from home with a noisy neighbour',
    'helping a new classmate who has just arrived from another city',
  ],
  'family-friends': [
    'planning a surprise party for a friend',
    'visiting grandparents in the countryside for the weekend',
    'a sibling borrows something without asking',
    'meeting an old classmate by chance after many years',
    'teaching a parent to use a new phone',
    'a misunderstanding in a group chat',
    'looking after a friend’s cat for a week',
    'a family photo that takes much longer than expected',
  ],
  'health-routine': [
    'catching a cold before an important day',
    'trying to get up early to exercise every morning',
    'a first visit to a doctor at a new hospital',
    'deciding to drink less coffee for a week',
    'a sleepless night because of the neighbours',
    'starting to run in the park and meeting other runners',
    'a sore back after moving furniture',
    'a new habit of cooking at home instead of ordering food',
  ],
  hobbies: [
    'learning to play a musical instrument from online videos',
    'joining a weekend photography club',
    'a first try at fishing with an uncle',
    'growing vegetables on a small balcony',
    'practising calligraphy with a retired neighbour',
    'a board game evening where the rules are unclear',
    'trying to learn to swim as an adult',
    'going to a concert of a favourite band',
  ],
  'culture-social': [
    'preparing for the Spring Festival with the family',
    'giving red envelopes for the first time',
    'a wedding banquet with many unfamiliar customs',
    'watching the moon and eating mooncakes at Mid-Autumn Festival',
    'being invited to a colleague’s home for dinner',
    'a Dragon Boat Festival race by the river',
    'visiting a temple fair',
    'a language exchange evening with new people',
  ],
  'problem-solving': [
    'locking the keys inside the flat',
    'a phone battery dying while trying to find a friend',
    'a water pipe leaking in the kitchen at night',
    'forgetting the password to an important account',
    'losing a wallet on the bus',
    'a bicycle with a flat tyre on the way to work',
    'the electricity going out during a storm',
    'a restaurant booking that was never recorded',
  ],
};

export function chooseScenario(topic: TopicId, usedRecently: string[], random: () => number = Math.random): string {
  const all = SCENARIOS[topic];
  const fresh = all.filter((s) => !usedRecently.includes(s));
  const pool = fresh.length > 0 ? fresh : all;
  return pool[Math.floor(random() * pool.length)]!;
}
