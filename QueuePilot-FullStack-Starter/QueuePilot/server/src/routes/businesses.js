
import { Router } from 'express';

import Business from '../models/Business.js';
import Service from '../models/Service.js';
import User from '../models/User.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

const router = Router();

// Public: list active businesses
router.get('/', async (req, res, next) => {
  try {
    const filter = { isActive: true };

    if (req.query.category) {
      filter.category = req.query.category;
    }

    if (req.query.search) {
      filter.name = {
        $regex: String(req.query.search).slice(0, 60),
        $options: 'i'
      };
    }

    const businesses = await Business.find(filter).sort({ name: 1 });

    res.json({ businesses });
  } catch (e) {
    next(e);
  }
});

// Owner: get own active business
router.get(
  '/mine',
  protect,
  allowRoles('business_admin'),
  async (req, res, next) => {
    try {
      const businessId = req.user.business?._id || req.user.business;

      const business = await Business.findOne({
        _id: businessId,
        isActive: true
      });

      if (!business) {
        return res.status(404).json({
          message: 'Active business not found.'
        });
      }

      res.json({ business });
    } catch (e) {
      next(e);
    }
  }
);

// Owner: update own business
router.patch(
  '/mine',
  protect,
  allowRoles('business_admin'),
  async (req, res, next) => {
    try {
      const businessId = req.user.business?._id || req.user.business;

      const allowedFields = [
        'name',
        'category',
        'description',
        'address',
        'phone',
        'openingTime',
        'closingTime'
      ];

      const updates = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      const business = await Business.findOneAndUpdate(
        {
          _id: businessId,
          isActive: true
        },
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!business) {
        return res.status(404).json({
          message: 'Active business not found.'
        });
      }

      res.json({
        business,
        message: 'Business profile updated.'
      });
    } catch (e) {
      next(e);
    }
  }
);

// Owner: delete owner login and deactivate business/services.
// Business, service and appointment history are preserved.
router.delete(
  '/mine',
  protect,
  allowRoles('business_admin'),
  async (req, res, next) => {
    try {
      const businessId = req.user.business?._id || req.user.business;
      const ownerId = req.user._id;

      if (!businessId) {
        return res.status(400).json({
          message: 'Your account is not linked to a business.'
        });
      }

      const business = await Business.findById(businessId);

      if (!business) {
        return res.status(404).json({
          message: 'Business record not found.'
        });
      }

      // Deactivate all services belonging to this business.
      await Service.updateMany(
        { business: businessId },
        { $set: { isActive: false } }
      );

      // Deactivate the business.
      await Business.updateOne(
        { _id: businessId },
        { $set: { isActive: false } }
      );

      // Delete the owner's login record.
      // This releases the unique email address for future registration.
      await User.findByIdAndDelete(ownerId);

      // Notify public live queue viewers.
      req.io?.to(`business:${businessId}`).emit('queue-updated', {
        businessId: String(businessId),
        reason: 'business-deactivated'
      });

      res.json({
        message: 'Business account closed successfully. The owner login has been deleted, the business and services are inactive, and appointment history has been preserved. You can register again using the same email.'
      });
    } catch (e) {
      next(e);
    }
  }
);

// Public: get one active business and its active services
router.get('/:id', async (req, res, next) => {
  try {
    const business = await Business.findOne({
      _id: req.params.id,
      isActive: true
    });

    if (!business) {
      return res.status(404).json({
        message: 'Business not found.'
      });
    }

    const services = await Service.find({
      business: business._id,
      isActive: true
    }).sort({ name: 1 });

    res.json({
      business,
      services
    });
  } catch (e) {
    next(e);
  }
});

export default router;
