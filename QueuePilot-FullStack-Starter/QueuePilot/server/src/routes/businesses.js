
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
  // Per-file and per-request safety limits. The gallery itself has no total cap.
  limits: { fileSize: 100 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
    const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.mimetype);
    if (!isImage && !isVideo) {
      return cb(new Error('Use JPG, PNG, WEBP or GIF images, or MP4, WEBM or MOV videos.'));
    }
    cb(null, true);
  }
});

function uploadMediaToCloudinary(buffer, resourceType) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'queuepilot/business-media',
        resource_type: resourceType,
        ...(resourceType === 'video' ? { chunk_size: 6_000_000 } : {})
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

// Owner: add business photos and videos. No total gallery item limit.
// A maximum of 10 files per request prevents oversized multipart requests.
router.post(
  '/mine/media',
  protect,
  allowRoles('business_admin'),
  upload.array('media', 10),
  async (req, res, next) => {
    const uploaded = [];
    try {
      const businessId = req.user.business?._id || req.user.business;
      if (!businessId) return res.status(400).json({ message: 'Your account is not linked to a business.' });
      if (!req.files?.length) return res.status(400).json({ message: 'Please select at least one photo or video.' });

      const business = await Business.findOne({ _id: businessId, isActive: true });
      if (!business) return res.status(404).json({ message: 'Active business not found.' });

      for (const file of req.files) {
        const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
        const result = await uploadMediaToCloudinary(file.buffer, mediaType);
        uploaded.push({
          type: mediaType,
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format || '',
          originalName: file.originalname
        });
      }

      business.businessMedia.push(...uploaded);
      await business.save();
      res.status(201).json({ message: 'Business media uploaded successfully.', businessMedia: business.businessMedia });
    } catch (e) {
      await Promise.allSettled(uploaded.map(item => cloudinary.uploader.destroy(item.publicId, { resource_type: item.type === 'video' ? 'video' : 'image' })));
      next(e);
    }
  }
);

// Owner: delete one gallery item (photo or video).
router.delete(
  '/mine/media/:mediaId',
  protect,
  allowRoles('business_admin'),
  async (req, res, next) => {
    try {
      const businessId = req.user.business?._id || req.user.business;
      const business = await Business.findOne({ _id: businessId, isActive: true });
      if (!business) return res.status(404).json({ message: 'Active business not found.' });
      const media = business.businessMedia.id(req.params.mediaId);
      if (!media) return res.status(404).json({ message: 'Gallery item not found.' });

      await cloudinary.uploader.destroy(media.publicId, {
        resource_type: media.type === 'video' ? 'video' : 'image'
      });
      media.deleteOne();
      await business.save();
      res.json({ message: 'Gallery item deleted successfully.', businessMedia: business.businessMedia });
    } catch (e) {
      next(e);
    }
  }
);

// Public: translate the business description from English on demand.
router.post('/:id/translate', async (req, res, next) => {
  try {
    const language = String(req.body.language || '').toLowerCase();
    const supported = ['hi', 'te', 'ta', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'ur', 'fr', 'es', 'de', 'it', 'pt', 'ar', 'zh', 'ja', 'ko', 'ru'];
    if (!supported.includes(language)) return res.status(400).json({ message: 'Unsupported target language.' });
    const business = await Business.findOne({ _id: req.params.id, isActive: true }).select('description');
    if (!business) return res.status(404).json({ message: 'Business not found.' });
    if (!business.description) return res.json({ translatedText: '' });

    const params = new URLSearchParams({ q: business.description, langpair: `en|${language}` });
    const response = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`);
    if (!response.ok) throw new Error('Translation service is temporarily unavailable.');
    const result = await response.json();
    const translatedText = result.responseData?.translatedText;
    if (!translatedText) throw new Error('Could not translate this description right now.');
    res.json({ translatedText });
  } catch (e) {
    res.status(502).json({ message: e.message || 'Translation service is unavailable.' });
  }
});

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
