
import * as webpush from 'web-push';
import User from '../models/User.js';

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;

const subject =
  process.env.VAPID_SUBJECT || 'mailto:admin@queuepilot.app';

let configured = false;

if (publicKey && privateKey) {
  webpush.setVapidDetails(
    subject,
    publicKey,
    privateKey
  );

  configured = true;
} else {
  console.warn(
    'Web Push is not configured. Check VAPID environment variables.'
  );
}

export async function sendPushToUser(userId, payload) {
  if (!configured) {
    console.warn('Web Push is not configured.');
    return;
  }

  const user = await User.findById(userId)
    .select('pushSubscriptions');

  if (!user?.pushSubscriptions?.length) {
    return;
  }

  const stale = [];

  await Promise.all(
    user.pushSubscriptions.map(async subscription => {
      try {
        await webpush.sendNotification(
          subscription,
          JSON.stringify(payload),
          { TTL: 3600 }
        );
      } catch (error) {
        if (
          error.statusCode === 404 ||
          error.statusCode === 410
        ) {
          stale.push(subscription.endpoint);
        } else {
          console.error(
            'Push failed:',
            error.statusCode,
            error.message
          );
        }
      }
    })
  );

  if (stale.length) {
    await User.updateOne(
      { _id: userId },
      {
        $pull: {
          pushSubscriptions: {
            endpoint: { $in: stale }
          }
        }
      }
    );
  }
}
