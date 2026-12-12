import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/createApiApp.ts';

const apiApp = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const rawUrl = req.url || '/api';
    const parsedUrl = new URL(rawUrl, 'http://localhost');

    if (!parsedUrl.pathname.startsWith('/api')) {
      const routeParam = parsedUrl.searchParams.get('...route') || parsedUrl.searchParams.get('route');
      parsedUrl.searchParams.delete('...route');
      parsedUrl.searchParams.delete('route');
      const suffix = routeParam ? `/${routeParam.replace(/^\/+/, '')}` : '';
      parsedUrl.pathname = `/api${suffix}`;
      req.url = `${parsedUrl.pathname}${parsedUrl.search}`;
    }

    return apiApp(req as any, res as any);
  } catch (err) {
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'تعذر معالجة طلب الخادم' }));
    }
  }
}
