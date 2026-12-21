import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(uri = env.mongoUri) {
  if (!uri) {
    throw new Error('Missing MongoDB connection URI in environment variables.');
  }

  const connection = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${connection.connection.name}`);
  return connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
