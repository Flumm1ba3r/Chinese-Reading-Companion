/**
 * Validates every published story, the manifest and the learning paths.
 * Exits with code 1 on errors; prints warnings (e.g. readings to double-check) without failing.
 */
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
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

console.log(`${loaded.length} stories checked, ${errors} error(s)`);
process.exit(errors > 0 ? 1 : 0);
