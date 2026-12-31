import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { apiRoutes } from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// `routes` can be replaced in tests.
export function createApp(config, { routes = apiRoutes(config) } = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors({
    origin: config.frontendOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));
  if (config.nodeEnv === 'development') app.use(morgan('dev'));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.use(config.apiPrefix || '/', routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
