/**
 * Validates every published story, the manifest and the learning paths.
 * Exits with code 1 on errors; prints warnings (e.g. readings to double-check) without failing.
 */
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { CharacterDictionarySchema } from '../src/schemas/story.schema';
import { storyText } from '../src/schemas/story.checks';
import { lookupCharacter } from './lib/character-dictionary';
import {
  buildManifest,
  CONTENT_DIR,
  loadStories,
  ManifestSchema,
  PathsFileSchema,
  pinyinWarnings,
  readJson,
} from './lib/content';

let errors = 0;
const loaded = await loadStories();

for (const { file, story, issues } of loaded) {
  for (const issue of issues) {
    if (issue.severity === 'error') errors++;
    console.log(`${issue.severity === 'error' ? 'ERROR' : 'warn '} ${file}: ${issue.message}`);
  }
  if (story) for (const w of pinyinWarnings(story)) console.log(`note  ${file}: ${w}`);
}

const paths = PathsFileSchema.safeParse(await readJson(path.join(CONTENT_DIR, 'paths.json')));
if (!paths.success) {
  errors++;
  console.log(`ERROR paths.json: ${paths.error.message}`);
}

const manifest = ManifestSchema.safeParse(await readJson(path.join(CONTENT_DIR, 'manifest.json')));
const stories = loaded.flatMap((l) => (l.story ? [l.story] : []));
if (!manifest.success) {
  errors++;
  console.log(`ERROR manifest.json: ${manifest.error.message}`);
} else if (!isDeepStrictEqual(manifest.data, buildManifest(stories))) {
  errors++;
  console.log('ERROR manifest.json is out of date: run npm run update:manifest');
}

if (paths.success) {
  const pathIds = new Set(paths.data.paths.map((p) => p.id));
  for (const s of stories) {
    if (s.pathId && !pathIds.has(s.pathId)) {
      errors++;
      console.log(`ERROR ${s.id}: unknown pathId "${s.pathId}"`);
    }
  }
}

const dictionary = CharacterDictionarySchema.safeParse(await readJson(path.join(CONTENT_DIR, 'characters.json')).catch(() => null));
if (!dictionary.success) {
  errors++;
  console.log('ERROR characters.json is missing or invalid: run npm run build:characters');
} else {
  for (const s of stories) {
    const missing = [...new Set(storyText(s).match(/\p{Script=Han}/gu) ?? [])].filter((c) => !dictionary.data.characters[c]);
    for (const c of missing) {
      if (lookupCharacter(c)) {
        errors++;
        console.log(`ERROR ${s.id}: character ${c} is missing from characters.json: run npm run build:characters`);
      } else {
        console.log(`note  ${s.id}: CC-CEDICT has no entry for ${c}`);
      }
    }
  }
}

console.log(`${loaded.length} stories checked, ${errors} error(s)`);
process.exit(errors > 0 ? 1 : 0);
