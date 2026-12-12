
import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import User from '../models/User.js';

const router = Router();

router.get('/public-key', (req, res) => {
  res.json({
    publicKey: process.env.VAPID_PUBLIC_KEY || ''
  });
});

// Save device subscription
router.post(
  '/subscribe',
  protect,
  allowRoles('customer'),
  async (req, res, next) => {
    try {
      const sub = req.body;

      if (
        !sub?.endpoint ||
        !sub?.keys?.p256dh ||
        !sub?.keys?.auth
      ) {
        return res.status(400).json({
          message: 'Invalid push subscription.'
        });
      }

      await User.updateOne(
        { _id: req.user._id },
        {
          $pull: {
            pushSubscriptions: {
              endpoint: sub.endpoint
            }
          }
        }
      );

      await User.updateOne(
        { _id: req.user._id },
        {
          $push: {
            pushSubscriptions: sub
          }
        }
      );

      res.status(201).json({
        message: 'Notifications enabled successfully.'
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
