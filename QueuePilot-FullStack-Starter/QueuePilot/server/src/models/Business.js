
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  category: {
    type: String,
    enum: [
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
    ],
    default: 'Other'
  },

  description: {
    type: String,
    default: '',
    maxlength: 500
  },

  address: {
    type: String,
    default: ''
  },

  phone: {
    type: String,
    default: ''
  },

  businessImages: {
    type: [
      {
        url: {
          type: String,
          required: true
        },
        publicId: {
          type: String,
          required: true
        }
      }
    ],
    default: [],
    validate: {
      validator: images => images.length <= 10,
      message: 'A maximum of 10 business images is allowed.'
    }
  },

  // New gallery supports images and videos. No lifetime item-count limit;
  // uploads are sent in batches to keep each request manageable.
  businessMedia: {
    type: [{
      type: { type: String, enum: ['image', 'video'], required: true },
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      format: { type: String, default: '' },
      originalName: { type: String, default: '' }
    }],
    default: []
  },

  isActive: {
    type: Boolean,
    default: true
  },

  openingTime: {
    type: String,
    default: '09:00'
  },

  closingTime: {
    type: String,
    default: '18:00'
  }

}, { timestamps: true });

export default mongoose.model('Business', schema);
