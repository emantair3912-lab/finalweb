/**
 * Server-Side Tariff Calculation Helper (utils/tariff.js)
 * Single source of truth for bill calculations on the backend.
 */

const TARIFF = {
  ratePerKwh: 38.50,
  fixedCharge: 250,
  taxRate: 0.17
};

function calculateBill(units, customRate = TARIFF.ratePerKwh) {
  const u = Math.max(0, Number(units) || 0);
  const rate = Math.max(1, Number(customRate) || TARIFF.ratePerKwh);
  const energyCharges = u * rate;
  const fixedCharges = u > 0 ? TARIFF.fixedCharge : 0;
  const taxes = (energyCharges + fixedCharges) * TARIFF.taxRate;
  const totalAmount = energyCharges + fixedCharges + taxes;

  return {
    units: u,
    rate,
    energyCharges: Number(energyCharges.toFixed(2)),
    fixedCharges,
    taxes: Number(taxes.toFixed(2)),
    totalAmount: Number(totalAmount.toFixed(2))
  };
}

module.exports = { TARIFF, calculateBill };

