import TelegramBot from 'node-telegram-bot-api';
import logger from '../utils/logger.js';

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

export async function sendNotification(chatId, message, imageUrl = null) {
  try {
    const buttons = {
      reply_markup: {
        inline_keyboard: [[
          { text: '📋 Copy Message', callback_data: 'copy' },
          { text: '✅ Mark Sent', callback_data: 'sent' }
        ]]
      }
    };

    if (imageUrl) {
      await bot.sendPhoto(chatId, imageUrl, {
        caption: message,
        ...buttons
      });
    } else {
      await bot.sendMessage(chatId, message, buttons);
    }

    logger.info(`Telegram sent to ${chatId}`);
    return true;
  } catch (error) {
    logger.error(`Telegram error: ${error.message}`);
    return false;
  }
}

export default { sendNotification };