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