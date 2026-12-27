import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DEV_PREVIEW_MODE, IS_PROD, createApiApp } from './server/app.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer(): Promise<void> {
  const app = createApiApp();

  // Frontend mounting: Vite middleware in dev, built static dist/ in prod
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `PaySorter multi-portal server listening on http://localhost:${PORT}${
        DEV_PREVIEW_MODE ? ' [DEVELOPER PREVIEW MODE ACTIVE]' : ''
      }`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start PaySorter server:', err);
  process.exit(1);
});
