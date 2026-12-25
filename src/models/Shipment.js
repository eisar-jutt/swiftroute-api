const mongoose = require('mongoose');
const { STATUS } = require('../utils/constants');

const party = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
  },
  { _id: false }
);

const historyEntry = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(STATUS), required: true },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sender: { type: party, required: true },
    receiver: { type: party, required: true },
    packageDetails: {
      category: { type: String, required: true },
      weightKg: { type: Number, required: true },
      deliveryType: { type: String, enum: ['Standard', 'Express'], required: true },
    },
    price: { type: Number, required: true },
    status: { type: String, enum: Object.values(STATUS), default: STATUS.PENDING, index: true },
    history: [historyEntry],

    // Cash on Delivery tracking
    paymentMethod: { type: String, enum: ['Prepaid', 'COD'], default: 'Prepaid' },
    codAmount: { type: Number, default: 0 },
    codStatus: {
      type: String,
      enum: ['Not Applicable', 'Pending', 'Collected', 'Settled'],
      default: 'Not Applicable',
    },
    codSettledAt: Date,

    // Rider assignment and OTP proof of delivery
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider' },
    deliveryOtp: { type: String, select: false },
    otpAttempts: { type: Number, default: 0, select: false },
    deliveredAt: Date,
  },
  // optimisticConcurrency stops two requests overwriting each other (e.g. cancel vs pickup)
  { timestamps: true, optimisticConcurrency: true }
);

shipmentSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.deliveryOtp;
    delete ret.otpAttempts;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Shipment', shipmentSchema);
