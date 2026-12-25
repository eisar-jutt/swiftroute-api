const Shipment = require('../models/Shipment');
const AppError = require('../utils/AppError');
const calculatePrice = require('../utils/priceCalculator');
const generateTrackingId = require('../utils/generateTrackingId');
const { STATUS } = require('../utils/constants');

const findOwn = async (req, select = '') => {
  const shipment = await Shipment.findOne({ _id: req.params.id, user: req.user._id }).select(select);
  if (!shipment) throw new AppError(404, 'Shipment not found');
  return shipment;
};

exports.createShipment = async (req, res) => {
  const data = req.validated;
  const { weightKg, deliveryType } = data.packageDetails;
  const doc = {
    ...data,
    user: req.user._id,
    price: calculatePrice(weightKg, deliveryType),
    codStatus: data.paymentMethod === 'COD' ? 'Pending' : 'Not Applicable',
    history: [{ status: STATUS.PENDING, note: 'Booking confirmed' }],
  };

  // Retry if the random tracking ID already exists
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const shipment = await Shipment.create({ ...doc, trackingId: generateTrackingId() });
      return res.status(201).json({ success: true, shipment });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new AppError(500, 'Could not generate a tracking ID');
};

exports.trackShipment = async (req, res) => {
  const s = await Shipment.findOne({ trackingId: req.params.trackingId.toUpperCase() });
  if (!s) throw new AppError(404, 'No parcel found with this tracking ID');

  // Only safe fields: no names, phones, emails or addresses
  res.json({
    success: true,
    tracking: {
      trackingId: s.trackingId,
      status: s.status,
      from: s.sender.city,
      to: s.receiver.city,
      deliveryType: s.packageDetails.deliveryType,
      timeline: s.history,
    },
  });
};

exports.getMyShipments = async (req, res) => {
  const filter = { user: req.user._id };
  if (req.validated.status) filter.status = req.validated.status;
  const shipments = await Shipment.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: shipments.length, shipments });
};

exports.cancelShipment = async (req, res) => {
  const shipment = await findOwn(req);
  if (shipment.status !== STATUS.PENDING) {
    throw new AppError(400, `Only Pending shipments can be cancelled (current: ${shipment.status})`);
  }
  shipment.status = STATUS.CANCELLED;
  shipment.codStatus = 'Not Applicable';
  shipment.history.push({ status: STATUS.CANCELLED, note: 'Cancelled by customer' });
  await shipment.save();
  res.json({ success: true, shipment });
};

// The customer shares this OTP with the receiver, who gives it to the rider
exports.getDeliveryOtp = async (req, res) => {
  const shipment = await findOwn(req, '+deliveryOtp');
  if (shipment.status !== STATUS.OUT_FOR_DELIVERY) {
    throw new AppError(400, 'OTP is available only when the parcel is Out for Delivery');
  }
  res.json({ success: true, trackingId: shipment.trackingId, otp: shipment.deliveryOtp });
};
