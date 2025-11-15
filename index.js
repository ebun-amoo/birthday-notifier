import express from 'express';
import cron from 'node-cron';
import dotenv from 'dotenv';
import { checkBirthdays } from './jobs/checkBirthdays.js';
import logger from './utils/logger.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Check birthdays every hour
cron.schedule('0 * * * *', () => {
  logger.info('Cron job triggered');
  checkBirthdays();
});

// Keep service awake (Render free tier)
if (process.env.SELF_PING_URL) {
  cron.schedule('*/10 * * * *', async () => {
    try {
      await fetch(process.env.SELF_PING_URL + '/health');
    } catch (error) {
      logger.error('Ping failed');
    }
  });
}

// Start server
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info('Cron jobs started');
  
  // Run check immediately on startup
  checkBirthdays();
});