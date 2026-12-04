
import { Router } from 'express';

import Service from '../models/Service.js';
import Business from '../models/Business.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

const router = Router();

const ownerOnly = [
  protect,
  allowRoles('business_admin')
];

async function getActiveOwnerBusiness(req) {
  const businessId = req.user.business?._id || req.user.business;

  if (!businessId) return null;

  return Business.findOne({
    _id: businessId,
    isActive: true
  });
}

// Get services belonging to the logged-in owner's active business
router.get('/mine', ...ownerOnly, async (req, res, next) => {
  try {
    const business = await getActiveOwnerBusiness(req);

    if (!business) {
      return res.status(404).json({
        message: 'Your active business account was not found.'
      });
    }

    const services = await Service.find({
      business: business._id
    }).sort({ createdAt: -1 });

    res.json({ services });
  } catch (e) {
    next(e);
  }
});

// Add a service
router.post('/', ...ownerOnly, async (req, res, next) => {
  try {
    const business = await getActiveOwnerBusiness(req);

    if (!business) {
      return res.status(404).json({
        message: 'Your active business account was not found.'
      });
    }

    const {
      name,
      description = '',
      durationMinutes = 15,
      price = 0
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        message: 'Service name is required.'
      });
    }

    const duration = Number(durationMinutes);
    const servicePrice = Number(price);

    if (!Number.isFinite(duration) || duration < 5 || duration > 240) {
      return res.status(400).json({
        message: 'Duration must be between 5 and 240 minutes.'
      });
    }

    if (!Number.isFinite(servicePrice) || servicePrice < 0) {
      return res.status(400).json({
        message: 'Enter a valid service price.'
      });
    }

    const service = await Service.create({
      business: business._id,
      name: String(name).trim(),
      description,
      durationMinutes: duration,
      price: servicePrice,
      isActive: true
    });

    res.status(201).json({
      service,
      message: 'Service added successfully.'
    });
  } catch (e) {
    next(e);
  }
});

// Edit a service belonging to this owner's active business
router.patch('/:id', ...ownerOnly, async (req, res, next) => {
  try {
    const business = await getActiveOwnerBusiness(req);

    if (!business) {
      return res.status(404).json({
        message: 'Your active business account was not found.'
      });
    }

    const allowedFields = [
      'name',
      'description',
      'durationMinutes',
      'price',
      'isActive'
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.durationMinutes !== undefined) {
      updates.durationMinutes = Number(updates.durationMinutes);

      if (
        !Number.isFinite(updates.durationMinutes) ||
        updates.durationMinutes < 5 ||
        updates.durationMinutes > 240
      ) {
        return res.status(400).json({
          message: 'Duration must be between 5 and 240 minutes.'
        });
      }
    }

    if (updates.price !== undefined) {
      updates.price = Number(updates.price);

      if (!Number.isFinite(updates.price) || updates.price < 0) {
        return res.status(400).json({
          message: 'Enter a valid service price.'
        });
      }
    }

    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim();

      if (!updates.name) {
        return res.status(400).json({
          message: 'Service name is required.'
        });
      }
    }

    const service = await Service.findOneAndUpdate(
      {
        _id: req.params.id,
        business: business._id
      },
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!service) {
      return res.status(404).json({
        message: 'Service not found in your business.'
      });
    }

    res.json({
      service,
      message: 'Service updated successfully.'
    });
  } catch (e) {
    next(e);
  }
});

// Delete/deactivate a service while preserving appointment history
router.delete('/:id', ...ownerOnly, async (req, res, next) => {
  try {
    const business = await getActiveOwnerBusiness(req);

    if (!business) {
      return res.status(404).json({
        message: 'Your active business account was not found.'
      });
    }

    const service = await Service.findOneAndUpdate(
      {
        _id: req.params.id,
        business: business._id,
        isActive: true
      },
      {
        $set: { isActive: false }
      },
      { new: true }
    );

    if (!service) {
      return res.status(404).json({
        message: 'Active service not found in your business.'
      });
    }

    res.json({
      message: 'Service deleted successfully. Existing appointment records have been preserved.'
    });
  } catch (e) {
    next(e);
  }
});

export default router;
