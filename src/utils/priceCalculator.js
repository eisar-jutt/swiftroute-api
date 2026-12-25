// Rates in PKR: base price covers the first kg, then a charge per extra (started) kg
const RATES = {
  Standard: { base: 200, perKg: 100 },
  Express: { base: 350, perKg: 150 },
};

module.exports = function calculatePrice(weightKg, deliveryType) {
  const { base, perKg } = RATES[deliveryType];
  return base + Math.max(0, Math.ceil(weightKg) - 1) * perKg;
};
