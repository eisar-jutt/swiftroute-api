const STATUS = {
  PENDING: 'Pending',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

// Which status can follow which. Delivered and Cancelled are final.
const TRANSITIONS = {
  [STATUS.PENDING]: [STATUS.PICKED_UP, STATUS.CANCELLED],
  [STATUS.PICKED_UP]: [STATUS.IN_TRANSIT, STATUS.CANCELLED],
  [STATUS.IN_TRANSIT]: [STATUS.OUT_FOR_DELIVERY, STATUS.CANCELLED],
  [STATUS.OUT_FOR_DELIVERY]: [STATUS.DELIVERED, STATUS.IN_TRANSIT], // In Transit = failed attempt
  [STATUS.DELIVERED]: [],
  [STATUS.CANCELLED]: [],
};

const MAX_OTP_ATTEMPTS = 5;

module.exports = { STATUS, TRANSITIONS, MAX_OTP_ATTEMPTS };
