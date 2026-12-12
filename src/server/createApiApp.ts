import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { publicRouter } from '../routes/public.ts';
import { adminRouter } from '../routes/admin.ts';
import { authRouter } from '../routes/auth.ts';
import { isDatabaseConfigured } from '../db/poolConfig.ts';

export function mountApiRoutes(app: Express): void {
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') {
      return next();
    }
    if (!isDatabaseConfigured(process.env)) {
      return res.status(503).json({
        error:
          'قاعدة البيانات غير مهيأة في متغيرات البيئة (DATABASE_URL). يرجى إضافتها في إعدادات النشر.',
      });
    }
    return next();
  });

  app.use('/api', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  // Ensure unknown /api/* endpoints always return JSON rather than HTML 404 pages
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'مسار API المطلوب غير موجود' });
  });

  // Ensure malformed JSON payloads or unexpected Express errors return JSON rather than HTML
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      return next(err);
    }
    if (res.headersSent) {
      return next(err);
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'تنسيق بيانات JSON المرسلة غير صالح' });
    }
    console.error('Unhandled API error:', err);
    return res.status(err?.status || 500).json({
      error: 'حدث خطأ غير متوقع في الخادم',
    });
  });
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  mountApiRoutes(app);
  return app;
}
