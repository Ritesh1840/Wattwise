import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc, getDocs, collection, writeBatch, serverTimestamp, addDoc, deleteDoc, query, orderBy, limit, where }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const remoteIds = { households: new Set() };
const plain = v => JSON.parse(JSON.stringify(v)); // strips undefined, which Firestore rejects

// One parallel round trip for everything the dashboard needs. Returns null for a brand-new account.
// Accounts created before households existed are migrated in memory from the old appliances/scenarios collections.
export async function loadUserData(user) {
  const uref = doc(db, "users", user.uid);
  const [profile, settings, hh, legacy] = await Promise.all([
    getDoc(uref), getDoc(doc(uref, "preferences", "settings")),
    getDocs(collection(uref, "households")), getDocs(collection(uref, "appliances"))
  ]);
  if (!profile.exists()) await setDoc(uref, { name: user.displayName || "", email: user.email, photoURL: "", createdAt: serverTimestamp() });
  let households = hh.docs.map(d => ({ id: d.id, name: d.data().name, type: d.data().type, appliances: d.data().appliances || [], scenarios: d.data().scenarios || [] }));
  remoteIds.households = new Set(households.map(h => h.id));
  if (!households.length && legacy.docs.length) {
    const sc = await getDocs(collection(uref, "scenarios"));
    households = [{ id: crypto.randomUUID(), name: "My home", type: settings.data()?.profile || "Custom Household",
      appliances: legacy.docs.map(d => ({ ...d.data(), id: d.id })), scenarios: sc.docs.map(d => ({ ...d.data(), id: d.id })) }];
  }
  return settings.exists() ? { settings: settings.data(), households, photoData: profile.data()?.photoData || "" } : null;
}

export async function saveUserData(uid, s, theme) {
  const batch = writeBatch(db), keep = new Set();
  for (const h of s.households) {
    keep.add(h.id);
    batch.set(doc(db, "users", uid, "households", h.id), { name: h.name, type: h.type || "Custom Household",
      appliances: plain(h.appliances), scenarios: plain(h.scenarios), updatedAt: serverTimestamp() });
  }
  for (const id of remoteIds.households) if (!keep.has(id)) batch.delete(doc(db, "users", uid, "households", id));
  batch.set(doc(db, "users", uid, "preferences", "settings"),
    plain({ theme, preferredState: s.tariffId, billingDays: s.days, profile: s.profile, season: s.season, budget: s.budget, activeHousehold: s.activeHid }));
  await batch.commit();
  remoteIds.households = keep;
}

// Bill history. Each bill stores the inputs and tariff snapshot used, so later tariff edits never change it.
export const saveBill = async (uid, bill) => (await addDoc(collection(db, "users", uid, "billHistory"), { ...bill, createdAt: serverTimestamp() })).id;
export const listBills = async uid => (await getDocs(query(collection(db, "users", uid, "billHistory"), orderBy("createdAt", "desc"), limit(60)))).docs.map(d => ({ ...d.data(), id: d.id }));
export const removeBill = (uid, id) => deleteDoc(doc(db, "users", uid, "billHistory", id));
export const saveProfileName = (uid, name) => setDoc(doc(db, "users", uid), { name }, { merge: true });
export const saveProfilePhoto = (uid, photoData) => setDoc(doc(db, "users", uid), { photoData }, { merge: true });

// Shared report links: a public, unguessable-id copy of one bill estimate (no name, email or appliance list).
export const createShare = async (uid, data) => (await addDoc(collection(db, "shared"), { ...plain(data), ownerUid: uid, createdAt: serverTimestamp() })).id;
export const listShares = async uid => (await getDocs(query(collection(db, "shared"), where("ownerUid", "==", uid)))).docs.map(d => ({ ...d.data(), id: d.id }));
export const deleteShare = id => deleteDoc(doc(db, "shared", id));

// Tariffs. Reads are open to signed-in users; writes are enforced as admin-only by firestore.rules.
export const loadTariffs = async () => (await getDocs(collection(db, "tariffs"))).docs.map(d => ({ ...d.data(), id: d.id }));
export const isAdmin = async uid => (await getDoc(doc(db, "admins", uid))).exists();
export const saveTariff = t => setDoc(doc(db, "tariffs", t.id), { ...plain(t), updatedAt: serverTimestamp() });
export const deleteTariff = id => deleteDoc(doc(db, "tariffs", id));

// Removes every document the user owns, then the profile document. Call before deleting the auth account.
export async function deleteAccountData(uid) {
  const u = doc(db, "users", uid);
  for (const c of ["households", "appliances", "scenarios", "billHistory", "preferences"]) {
    const snap = await getDocs(collection(u, c)); const b = writeBatch(db);
    snap.docs.forEach(d => b.delete(d.ref)); await b.commit();
  }
  const mine = await getDocs(query(collection(db, "shared"), where("ownerUid", "==", uid)));
  const b = writeBatch(db); mine.docs.forEach(d => b.delete(d.ref)); await b.commit();
  await deleteDoc(u);
}
export const sendFeedback = (uid, message) => addDoc(collection(db, "feedback"), { uid, message, createdAt: serverTimestamp() });
