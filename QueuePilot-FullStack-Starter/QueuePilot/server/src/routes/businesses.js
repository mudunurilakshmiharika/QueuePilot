
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import { Router } from 'express';

import Business from '../models/Business.js';
import Service from '../models/Service.js';
import User from '../models/User.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new Error('Only JPG, PNG and WEBP images are allowed.')
      );
    }

    cb(null, true);
  }
});

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'queuepilot/business-images',
        resource_type: 'image'
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}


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

// Owner: upload business gallery images
router.post(
  '/mine/images',
  protect,
  allowRoles('business_admin'),
  upload.array('images', 10),
  async (req, res, next) => {
    const uploaded = [];

    try {
      const businessId =
        req.user.business?._id || req.user.business;

      if (!businessId) {
        return res.status(400).json({
          message: 'Your account is not linked to a business.'
        });
      }

      if (!req.files?.length) {
        return res.status(400).json({
          message: 'Please select at least one image.'
        });
      }

      const business = await Business.findOne({
        _id: businessId,
        isActive: true
      });

      if (!business) {
        return res.status(404).json({
          message: 'Active business not found.'
        });
      }

      if (business.businessImages.length + req.files.length > 10) {
        return res.status(400).json({
          message: 'A maximum of 10 business images is allowed.'
        });
      }

      for (const file of req.files) {
        const result = await uploadToCloudinary(file.buffer);

        uploaded.push({
          url: result.secure_url,
          publicId: result.public_id
        });
      }

      business.businessImages.push(...uploaded);

      await business.save();

      res.status(201).json({
        message: 'Business images uploaded successfully.',
        businessImages: business.businessImages
      });
    } catch (e) {
      // Clean up Cloudinary uploads if saving the business fails.
      await Promise.allSettled(
        uploaded.map(image =>
          cloudinary.uploader.destroy(image.publicId)
        )
      );

      next(e);
    }
  }
);

// Owner: delete one of their own business images
router.delete(
  '/mine/images/:imageId',
  protect,
  allowRoles('business_admin'),
  async (req, res, next) => {
    try {
      const businessId =
        req.user.business?._id || req.user.business;

      const business = await Business.findOne({
        _id: businessId,
        isActive: true
      });

      if (!business) {
        return res.status(404).json({
          message: 'Active business not found.'
        });
      }

      const image = business.businessImages.id(
        req.params.imageId
      );

      if (!image) {
        return res.status(404).json({
          message: 'Business image not found.'
        });
      }

      await cloudinary.uploader.destroy(image.publicId);

      image.deleteOne();

      await business.save();

      res.json({
        message: 'Business image deleted successfully.',
        businessImages: business.businessImages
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
