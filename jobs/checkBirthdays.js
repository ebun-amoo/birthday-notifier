import supabase from '../config/supabase.js';
import { sendNotification } from '../services/telegram.js';
import logger from '../utils/logger.js';

export async function checkBirthdays() {
  logger.info('Checking for birthdays...');

  try {
    // Get today's date
    const today = new Date();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    const year = today.getFullYear();
    const currentHour = today.getUTCHours();

    // Get all active managers
    const { data: managers, error: mgErr } = await supabase
      .from('community_managers')
      .select(`
        id,
        manager_name,
        telegram_chat_id,
        notification_time,
        telegram_enabled,
        communities (
          id,
          community_name,
          timezone
        )
      `)
      .eq('is_active', true)
      .eq('telegram_enabled', true)
      .not('telegram_chat_id', 'is', null);

    if (mgErr) throw mgErr;

    logger.info(`Found ${managers.length} active managers`);

    // Check each manager
    for (const manager of managers) {
      // Check if it's this manager's notification time
      const [notifHour] = manager.notification_time.split(':').map(Number);
      const timezone = manager.communities?.timezone || 'Africa/Lagos';
      const offset = timezone === 'Africa/Lagos' ? 1 : 0;
      const localHour = (currentHour + offset) % 24;

      if (localHour !== notifHour) {
        continue; // Not time yet for this manager
      }

      // Get birthdays for this community
      const { data: birthdays, error: bdErr } = await supabase
        .from('birthdays')
        .select('*')
        .eq('community_id', manager.communities.id)
        .eq('is_active', true);

      if (bdErr) throw bdErr;

      // Filter for today
      const todaysBirthdays = birthdays.filter(b => {
        const bDate = new Date(b.birth_date);
        const notSentYet = !b.last_sent_year || b.last_sent_year < year;
        return (
          bDate.getMonth() + 1 === month &&
          bDate.getDate() === day &&
          notSentYet
        );
      });

      // Notify manager about each birthday
      for (const birthday of todaysBirthdays) {
        const age = calculateAge(birthday.birth_date);
        const message = `🎉 Birthday Alert!\n\n${birthday.name} turns ${age} today!\n\nGroup: ${birthday.group_name || 'Main'}\nCommunity: ${manager.communities.community_name}`;

        const sent = await sendNotification(
          manager.telegram_chat_id,
          message,
          birthday.flyer_url
        );

        if (sent) {
          // Mark as sent
          await supabase
            .from('birthdays')
            .update({
              last_sent_year: year,
              times_sent: birthday.times_sent + 1
            })
            .eq('id', birthday.id);

          // Log notification
          await supabase
            .from('notification_log')
            .insert({
              community_id: manager.communities.id,
              birthday_id: birthday.id,
              manager_id: manager.id,
              notification_type: 'daily',
              channel: 'telegram',
              status: 'sent'
            });

          logger.info(`Notified ${manager.manager_name} about ${birthday.name}`);
        }
      }
    }

    logger.info('Birthday check complete');
  } catch (error) {
    logger.error(`Error checking birthdays: ${error.message}`);
  }
}

function calculateAge(birthDate) {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}