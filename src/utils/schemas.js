const { z } = require('zod');
const { STATUS } = require('./constants');

const text = z.string().trim().min(1).max(200);
const phone = z.string().trim().regex(/^\+?[0-9\- ]{7,20}$/, 'Invalid phone number');
const email = z.string().trim().toLowerCase().email();
const party = z.object({ name: text, phone, city: text, address: text });
const statuses = z.enum(Object.values(STATUS));

exports.register = z.object({
  name: text,
  email,
  password: z.string().min(6).max(72),
  phone,
});

exports.login = z.object({ email, password: z.string().min(1) });

exports.createShipment = z
  .object({
    sender: party,
    receiver: party,
    packageDetails: z.object({
      category: text,
      weightKg: z.number().positive().max(1000),
      deliveryType: z.enum(['Standard', 'Express']),
    }),
    paymentMethod: z.enum(['Prepaid', 'COD']).default('Prepaid'),
    codAmount: z.number().min(0).max(1000000).default(0),
  })
  .refine((d) => d.paymentMethod !== 'COD' || d.codAmount > 0, {
    path: ['codAmount'],
    message: 'codAmount must be greater than 0 for COD shipments',
  })
  .refine((d) => d.paymentMethod === 'COD' || d.codAmount === 0, {
    path: ['codAmount'],
    message: 'codAmount is only allowed for COD shipments',
  });

exports.updateStatus = z.object({
  status: statuses,
  note: z.string().trim().max(300).optional(),
  otp: z.string().regex(/^\d{4}$/, 'OTP must be 4 digits').optional(),
});

exports.createRider = z.object({ name: text, phone, city: text });

exports.assignRider = z.object({
  riderId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid riderId'),
});

exports.myShipmentsQuery = z.object({ status: statuses.optional() });

exports.allShipmentsQuery = z.object({
  status: statuses.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
