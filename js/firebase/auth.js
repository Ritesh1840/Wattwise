import { auth, isConfigured } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  sendPasswordResetEmail, updateProfile, signOut, onAuthStateChanged,
  sendEmailVerification, deleteUser, reauthenticateWithPopup, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export { isConfigured };
export const register = async (name, email, password) => {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
};
export const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export const updateName = name => updateProfile(auth.currentUser, { displayName: name });
export const sendVerification = () => sendEmailVerification(auth.currentUser);
// Deleting an account needs a recent sign-in, so re-authenticate first (password or Google popup).
export const reauth = pw => { const u = auth.currentUser; return u.providerData[0]?.providerId === "google.com"
  ? reauthenticateWithPopup(u, new GoogleAuthProvider()) : reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw)); };
export const removeAccount = () => deleteUser(auth.currentUser);
export const logout = () => signOut(auth);
// Resolves with the signed-in user (or null) once Firebase has restored the persisted session.
export const currentUser = () => new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });

const MESSAGES = {
  "auth/invalid-email": "Enter a valid email address.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-not-found": "No account uses this email.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Use a password with at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
  "auth/requires-recent-login": "Please sign in again, then retry.",
  "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
  "auth/operation-not-allowed": "This sign-in method is not enabled in the Firebase console."
};
export const authMessage = e => MESSAGES[e?.code] || "Something went wrong. Please try again.";
