/** Public repository of this app. Override with VITE_REPOSITORY_URL for a fork. */
export const REPOSITORY_URL = import.meta.env.VITE_REPOSITORY_URL ?? 'https://github.com/Flumm1ba3r/Chinese-Reading-Companion';

/** GitHub page with the "Run workflow" button for generating a story. */
export const GENERATE_WORKFLOW_URL = `${REPOSITORY_URL}/actions/workflows/generate-story.yml`;
