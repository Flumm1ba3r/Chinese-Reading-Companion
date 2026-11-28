/** Rebuilds public/content/manifest.json from the story files. Usage: npm run update:manifest */
import path from 'node:path';
import { buildManifest, CONTENT_DIR, loadStories, writeJson } from './lib/content';

const loaded = await loadStories();
const invalid = loaded.filter((l) => !l.story || l.issues.some((i) => i.severity === 'error'));
if (invalid.length > 0) {
  for (const l of invalid) console.error(`${l.file}: invalid, run npm run validate:content`);
  process.exit(1);
}
const changed = await writeJson(
  path.join(CONTENT_DIR, 'manifest.json'),
  buildManifest(loaded.flatMap((l) => (l.story ? [l.story] : []))),
);
console.log(changed ? 'manifest.json updated' : 'manifest.json already up to date');
