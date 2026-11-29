/** Rebuilds public/content/characters.json. Usage: npm run build:characters */
import { loadStories } from './lib/content';
import { DICTIONARY_FILE, writeCharacterDictionary } from './lib/character-dictionary';

const stories = (await loadStories()).flatMap((l) => (l.story ? [l.story] : []));
const changed = await writeCharacterDictionary(stories);
console.log(changed ? `${DICTIONARY_FILE} updated` : 'characters.json already up to date');
