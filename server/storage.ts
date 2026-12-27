import os from 'node:os';
import path from 'node:path';

/**
 * Shared writable storage directory resolver.
 * - Locally / persistent Node containers: `<cwd>/.data` (preserves all existing records).
 * - Vercel serverless runtime: `<os.tmpdir()>/paysorter-data` because `/var/task` is read-only.
 */
export const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

export const DATA_DIR = IS_VERCEL
  ? path.resolve(os.tmpdir(), 'paysorter-data')
  : path.resolve(process.cwd(), '.data');
