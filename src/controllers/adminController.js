const { randomInt } = require('crypto');
const Shipment = require('../models/Shipment');
const Rider = require('../models/Rider');
const AppError = require('../utils/AppError');
const { STATUS, TRANSITIONS, MAX_OTP_ATTEMPTS } = require('../utils/constants');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const findShipment = async (id, select = '') => {
  const shipment = await Shipment.findById(id).select(select);
  if (!shipment) throw new AppError(404, 'Shipment not found');
  return shipment;
};

exports.getStats = async (req, res) => {
  const countIf = (status) => ({ $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } });
  const codSum = (codStatus) => ({
    $sum: { $cond: [{ $eq: ['$codStatus', codStatus] }, '$codAmount', 0] },
  });

  const [result] = await Shipment.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: countIf(STATUS.PENDING),
        pickedUp: countIf(STATUS.PICKED_UP),
        inTransit: countIf(STATUS.IN_TRANSIT),
        outForDelivery: countIf(STATUS.OUT_FOR_DELIVERY),
        delivered: countIf(STATUS.DELIVERED),
        cancelled: countIf(STATUS.CANCELLED),
        // Revenue = delivery charges of delivered parcels only
        revenue: { $sum: { $cond: [{ $eq: ['$status', STATUS.DELIVERED] }, '$price', 0] } },
        codToSettle: codSum('Collected'),
        codSettled: codSum('Settled'),
      },
    },
    { $project: { _id: 0 } },
  ]);

  const empty = {
    total: 0, pending: 0, pickedUp: 0, inTransit: 0, outForDelivery: 0,
    delivered: 0, cancelled: 0, revenue: 0, codToSettle: 0, codSettled: 0,
  };
  res.json({ success: true, stats: result || empty });
};

exports.getAllShipments = async (req, res) => {
  const { status, search, page, limit } = req.validated;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = ['trackingId', 'sender.name', 'sender.city', 'receiver.name', 'receiver.city', 'receiver.phone']
      .map((field) => ({ [field]: regex }));
  }

  const [shipments, total] = await Promise.all([
    Shipment.find(filter)
      .populate('user', 'name email phone')
      .populate('rider', 'name phone city')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Shipment.countDocuments(filter),
  ]);

  res.json({ success: true, page, limit, total, totalPages: Math.ceil(total / limit), shipments });
};

exports.updateStatus = async (req, res) => {
  const { status, note, otp } = req.validated;
  const shipment = await findShipment(req.params.id, '+deliveryOtp +otpAttempts');

  if (!TRANSITIONS[shipment.status].includes(status)) {
    const allowed = TRANSITIONS[shipment.status].join(', ') || 'none (final status)';
    throw new AppError(400, `Cannot change ${shipment.status} to ${status}. Allowed: ${allowed}`);
  }

  if (status === STATUS.OUT_FOR_DELIVERY) {
    if (!shipment.rider) throw new AppError(400, 'Assign a rider before Out for Delivery');
    shipment.deliveryOtp = String(randomInt(1000, 10000));
    shipment.otpAttempts = 0;
  }

  if (status === STATUS.DELIVERED) {
    if (!otp) throw new AppError(400, 'otp is required to mark a parcel Delivered');
    // Count the attempt atomically so parallel requests cannot bypass the limit
    const counted = await Shipment.updateOne(
      { _id: shipment._id, otpAttempts: { $lt: MAX_OTP_ATTEMPTS } },
      { $inc: { otpAttempts: 1 } }
    );
    if (!counted.modifiedCount) {
      throw new AppError(400, 'Too many wrong OTPs. Move to In Transit and dispatch again for a new OTP');
    }
    if (otp !== shipment.deliveryOtp) throw new AppError(400, 'Invalid OTP');
    shipment.deliveredAt = new Date();
    shipment.deliveryOtp = undefined;
    if (shipment.paymentMethod === 'COD') shipment.codStatus = 'Collected';
  }

  if (status === STATUS.IN_TRANSIT) shipment.deliveryOtp = undefined;
  if (status === STATUS.CANCELLED) shipment.codStatus = 'Not Applicable';

  shipment.status = status;
  shipment.history.push({ status, note: note || `Status updated to ${status}` });
  await shipment.save();
  res.json({ success: true, shipment });
};

exports.deleteShipment = async (req, res) => {
  const shipment = await findShipment(req.params.id);
  if (shipment.codStatus === 'Collected') {
    throw new AppError(400, 'Settle the collected COD amount before deleting this shipment');
  }
  await shipment.deleteOne();
  res.json({ success: true, message: 'Shipment deleted' });
};

exports.settleCod = async (req, res) => {
  const shipment = await findShipment(req.params.id);
  if (shipment.codStatus !== 'Collected') {
    throw new AppError(400, `COD cannot be settled (codStatus: ${shipment.codStatus})`);
  }
  shipment.codStatus = 'Settled';
  shipment.codSettledAt = new Date();
  await shipment.save();
  res.json({ success: true, shipment });
};

exports.createRider = async (req, res) => {
  const rider = await Rider.create(req.validated);
  res.status(201).json({ success: true, rider });
};

exports.getRiders = async (req, res) => {
  const riders = await Rider.find().sort({ name: 1 });
  res.json({ success: true, count: riders.length, riders });
};

exports.assignRider = async (req, res) => {
  const shipment = await findShipment(req.params.id);
  if ([STATUS.DELIVERED, STATUS.CANCELLED, STATUS.OUT_FOR_DELIVERY].includes(shipment.status)) {
    throw new AppError(400, `Cannot assign a rider when status is ${shipment.status}`);
  }
  const rider = await Rider.findOne({ _id: req.validated.riderId, active: true });
  if (!rider) throw new AppError(404, 'Active rider not found');

  shipment.rider = rider._id;
  await shipment.save();
  res.json({ success: true, shipment });
};
