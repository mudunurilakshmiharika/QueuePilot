
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

import User from '../models/User.js';
import Business from '../models/Business.js';
import { protect } from '../middleware/auth.js';

const router = Router();

const businessCategories = [
  'Clinic',
  'Diagnostic Centre',
  'Salon',
  'Beauty Parlour',
  'Spa & Wellness',
  'Dental Clinic',
  'Hospital',
  'Vehicle Service Centre',
  'Repair Centre',
  'Electronics Repair',
  'Mobile Repair',
  'Tailoring & Boutique',
  'Education & Coaching',
  'Saree Pre Pleating & Box Folding',
  'Real Estate',
  'Automy',
  'Health Insurance',
  'Other'
];

// CUSTOMER REGISTRATION VALIDATION
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(10).max(20),
  address: z.string().trim().min(5).max(300)
});

// BUSINESS OWNER REGISTRATION VALIDATION
const businessRegisterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),

  businessName: z.string().trim().min(2).max(120),
  category: z.enum(businessCategories),

  description: z.string().max(1000).optional().default(''),
  address: z.string().max(300).optional().default(''),
  phone: z.string().max(20).optional().default(''),

  openingTime: z.string().optional().default('09:00'),
  closingTime: z.string().optional().default('18:00')
});

// SAFE USER RESPONSE
const safe = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  address: user.address || '',
  role: user.role,
  business: user.business || null
});

// JWT TOKEN
const makeToken = user =>
  jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

// CUSTOMER REGISTRATION
router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    if (await User.exists({ email })) {
      return res.status(409).json({
        message: 'Email already registered.'
      });
    }

    const user = await User.create({
      name: data.name,
      email,
      phone: data.phone,
      address: data.address,
      password: await bcrypt.hash(data.password, 12),
      role: 'customer'
    });

    res.status(201).json({
      token: makeToken(user),
      user: safe(user)
    });
  } catch (error) {
    next(error);
  }
});

// BUSINESS OWNER REGISTRATION
router.post('/register-business', async (req, res, next) => {
  let createdBusiness = null;

  try {
    const data = businessRegisterSchema.parse(req.body);
    const email = data.email.toLowerCase();

    if (await User.exists({ email })) {
      return res.status(409).json({
        message: 'Email already registered. Please login.'
      });
    }

    // Create business profile
    createdBusiness = await Business.create({
      name: data.businessName,
      category: data.category,
      description: data.description,
      address: data.address,
      phone: data.phone,
      openingTime: data.openingTime,
      closingTime: data.closingTime,
      isActive: true
    });

    try {
      // Create business owner account
      const user = await User.create({
        name: data.name,
        email,
        password: await bcrypt.hash(data.password, 12),
        role: 'business_admin',
        business: createdBusiness._id
      });

      const populatedUser = await User.findById(user._id)
        .populate('business');

      return res.status(201).json({
        message: 'Business account created successfully.',
        token: makeToken(user),
        user: safe(populatedUser)
      });
    } catch (userError) {
      // Remove business if owner creation fails
      await Business.findByIdAndDelete(createdBusiness._id);
      throw userError;
    }
  } catch (error) {
    next(error);
  }
});

// LOGIN
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '')
      .toLowerCase()
      .trim();

    const user = await User.findOne({ email })
      .select('+password')
      .populate('business');

    if (
      !user ||
      !(await bcrypt.compare(
        String(req.body.password || ''),
        user.password
      ))
    ) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    res.json({
      token: makeToken(user),
      user: safe(user)
    });
  } catch (error) {
    next(error);
  }
});

// CURRENT LOGGED-IN USER
router.get('/me', protect, (req, res) => {
  res.json({
    user: safe(req.user)
  });
});

export default router;
