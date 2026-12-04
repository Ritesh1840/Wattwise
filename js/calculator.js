export function applianceUnits(a, days) {
  const daily = (Number(a.watts) * Number(a.qty) * Number(a.hours)) / 1000;
  return { daily, monthly: daily * days };
}
export function householdUnits(appliances, days) {
  return appliances.reduce((sum,a)=>sum+applianceUnits(a,days).monthly,0);
}
export function validateAppliance(a) {
  if (!a.name?.trim()) return "Please enter an appliance name.";
  if (!(a.watts > 0 && a.watts <= 20000)) return "Wattage must be between 1 and 20,000 W.";
  if (!(Number.isInteger(Number(a.qty)) && a.qty >= 1 && a.qty <= 50)) return "Quantity must be a whole number from 1 to 50.";
  if (!(a.hours >= 0 && a.hours <= 24)) return "Daily usage must be between 0 and 24 hours.";
  return "";
}
