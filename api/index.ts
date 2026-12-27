import { createApiApp } from '../server/app.ts';

/**
 * Vercel Serverless Function entrypoint for all /api/* routes.
 * Reuses the exact Express API app without Vite middleware or app.listen().
 */
const app = createApiApp();

export default app;
