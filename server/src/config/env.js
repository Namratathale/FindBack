import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({
  path: path.resolve(import.meta.dirname, '../../.env'),
});

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  mongoUriTest: process.env.MONGODB_URI_TEST || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
