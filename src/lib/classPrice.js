// Class prices: base price (by program and class type) + teacher materials fee.
// Works with planner rows (snake_case) and catalog offerings (camelCase).

const num = (v) => Number(v || 0);

export const money = (v) => `$${num(v).toFixed(2).replace(/\.00$/, "")}`;

// The price parts one student pays. funded = the student is state-funded (only true while funded pricing is on).
export function classPrice(offering, { funded = false } = {}) {
  if (!offering) return { total: 0, base: 0, materials: 0 };
  const materials = num(offering.materials_fee ?? offering.materialsFee);
  const fundedTotal = offering.funded_fee ?? offering.fundedFee;
  if (funded && fundedTotal != null) {
    return { total: num(fundedTotal), base: num(offering.funded_base_fee ?? offering.fundedBaseFee), materials };
  }
  const total = num(offering.fee);
  const base = offering.base_fee ?? offering.baseFee;
  return { total, base: base == null ? total - materials : num(base), materials };
}

// "$45 ($20 class + $25 materials)", "$20", or "No class fee".
export function priceText(offering, options) {
  const { total, base, materials } = classPrice(offering, options);
  if (total === 0) return "No class fee";
  if (materials > 0 && base > 0) return `${money(total)} (${money(base)} class + ${money(materials)} materials)`;
  if (materials > 0) return `${money(total)} materials`;
  return money(total);
}

// Only when funded pricing is switched on for the year; otherwise null.
export function fundedPriceText(offering) {
  if ((offering?.funded_fee ?? offering?.fundedFee) == null) return null;
  return priceText(offering, { funded: true });
}