
import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import User from '../models/User.js';

const router = Router();

// Get VAPID public key
router.get('/public-key', (req, res) => {
  res.json({
    publicKey: process.env.VAPID_PUBLIC_KEY || ''
  });
});

// Register this device for the currently logged-in customer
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

      // Ensure this device belongs to only one account
      await User.updateMany(
        {
          pushSubscriptions: {
            $elemMatch: { endpoint: sub.endpoint }
          }
        },
        {
          $pull: {
            pushSubscriptions: { endpoint: sub.endpoint }
          }
        }
      );

      // Attach this device to the currently logged-in user
      await User.updateOne(
        { _id: req.user._id },
        {
          $push: {
            pushSubscriptions: sub
          }
        }
      );

      return res.status(201).json({
        message: 'Notifications enabled successfully.'
      });

    } catch (error) {
      next(error);
    }
  }
);

// Remove only this device from the current account on logout
router.post(
  '/unsubscribe',
  protect,
  allowRoles('customer'),
  async (req, res, next) => {
    try {
      const { endpoint } = req.body;

      if (!endpoint) {
        return res.status(400).json({
          message: 'Subscription endpoint is required.'
        });
      }

      await User.updateOne(
        { _id: req.user._id },
        {
          $pull: {
            pushSubscriptions: { endpoint }
          }
        }
      );

      return res.json({
        message: 'This device was disconnected successfully.'
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router;
