// Public, read-only view of one shared bill estimate. Needs no sign-in; Firestore rules allow reading this single document by its id.
import { db, isConfigured } from "./firebase/firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { money, num } from "./tariff-engine.js";

const out = document.getElementById("out");
const row = (label, value, strong) => { const d = document.createElement("div"); d.className = "charge-row";
  const a = document.createElement("span"), b = document.createElement(strong ? "strong" : "span"); a.textContent = label; b.textContent = value; d.append(a, b); return d; };
const fail = msg => { out.replaceChildren(Object.assign(document.createElement("p"), { className: "auth-msg err", textContent: msg })); };

(async () => {
  const id = new URLSearchParams(location.search).get("id");
  if (!id || !/^[A-Za-z0-9]{10,40}$/.test(id)) return fail("This link is not valid.");
  if (!isConfigured) return fail("This site is not connected to Firebase yet.");
  try {
    const snap = await getDoc(doc(db, "shared", id));
    if (!snap.exists()) return fail("This link has been revoked or does not exist.");
    const b = snap.data(), [y, m] = String(b.billingMonth).split("-");
    const h = document.createElement("h1"); h.textContent = "Bill estimate · " + new Date(y, m - 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
    const p = document.createElement("p"); p.className = "subhead"; p.textContent = `${b.tariff?.state || ""} · ${b.tariff?.status || ""} · ${b.days} days · ${num(b.totalUnits)} kWh`;
    const rows = [...(b.slabs || []).map(s => row(`${s.lower + 1}–${s.upper == null ? "Above" : s.upper} units: ${num(s.units)} × ₹${num(s.rate)}`, money(s.cost))),
      row("Fixed and other charges", money(b.fixedCharges + b.additionalCharges)), row("Electricity duty", money(b.electricityDuty)), row("Estimated total", money(b.estimatedTotal), true)];
    out.replaceChildren(h, p, ...rows);
  } catch (e) { console.error(e); fail("Could not load this estimate. Check your connection."); }
})();
