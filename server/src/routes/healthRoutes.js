import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

router.get('/', (req, res) => {
  const readyState = mongoose.connection.readyState;
  res.status(200).json({
    status: 'ok',
    db: READY_STATES[readyState] || 'unknown',
    dbConnected: readyState === 1,
    timestamp: new Date().toISOString(),
  });
});

export default router;
