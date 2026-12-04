export function calculateBill(units, tariff) {
  const slabs = tariff.slabs;
  let remaining = Math.max(0, units), lower = 0, energy = 0;
  const breakdown = [];
  for (const slab of slabs) {
    const upper = slab.upto == null ? Infinity : slab.upto;
    const capacity = upper === Infinity ? remaining : Math.max(0, upper - lower);
    const used = Math.min(remaining, capacity);
    const cost = used * slab.rate;
    breakdown.push({ lower, upper, units: used, rate: slab.rate, cost });
    energy += cost; remaining -= used; lower = upper;
    if (remaining <= 1e-9) break;
  }
  const fixed = Number(tariff.fixedCharge || 0);
  const other = (tariff.otherCharges || []).reduce((s, c) => s + Number(c.amount || 0), 0);
  const dutyBase = tariff.duty?.type === "percent_total" ? energy + fixed + other : energy;
  const duty = dutyBase * Number(tariff.duty?.value || 0) / 100;
  return { units, energy, fixed, other, duty, total: energy + fixed + other + duty, slabs: breakdown, dutyType: tariff.duty?.type || "percent_energy", dutyRate: tariff.duty?.value || 0 };
}
export const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Math.round(n));
export const num = n => new Intl.NumberFormat("en-IN",{maximumFractionDigits:1}).format(n);
