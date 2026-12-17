/**
 * Shared Philippine BIR 12% VAT-Inclusive calculation helper.
 * Mirrors frontend/src/utils/vatMath.js & mobile/src/utils/vatMath.js.
 */
function computeBirVatBreakdown(vatInclusivePrice, durationDays = 1) {
  const grossPrice = Math.round((Number(vatInclusivePrice) || 0) * 100) / 100;
  const days = Math.max(1, parseInt(durationDays, 10) || 1);
  const netSales = Math.round((grossPrice / 1.12) * 100) / 100;
  const vatAmount = Math.round((grossPrice - netSales) * 100) / 100;
  const dailyRate = Math.round((grossPrice / days) * 100) / 100;

  return {
    grossPrice,
    netSales,
    vatAmount,
    dailyRate,
  };
}

module.exports = { computeBirVatBreakdown };
