import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  phone: {
  type: String,
  trim: true,
  maxlength: 20,
  default: ''
},

address: {
  type: String,
  trim: true,
  maxlength: 300,
  default: ''
},

  password: {
    type: String,
    required: true,
    select: false
  },

  role: {
    type: String,
    enum: ['customer', 'business_admin', 'super_admin'],
    default: 'customer'
  },

  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Business',
    default: null
  },

  // Store mobile and browser push subscriptions
  pushSubscriptions: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  }

}, { timestamps: true });

export default mongoose.model('User', schema);