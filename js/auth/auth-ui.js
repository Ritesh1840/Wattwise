import { register, login, loginWithGoogle, resetPassword, currentUser, authMessage, isConfigured } from "../firebase/auth.js";
const $ = id => document.getElementById(id);
const mode = document.body.dataset.mode; // "login" | "register"
const show = (msg, ok = false) => { const el = $("authMsg"); el.textContent = msg; el.className = "auth-msg " + (ok ? "ok" : "err"); };
const go = () => location.replace("dashboard.html");

async function run(btn, fn) {
  if (btn.disabled) return;               // prevents duplicate submissions
  const label = btn.textContent; btn.disabled = true; btn.textContent = "Please wait…";
  try { await fn(); } catch (e) { show(authMessage(e)); } finally { btn.disabled = false; btn.textContent = label; }
}

if (!isConfigured) show("Firebase is not configured yet. Add your project keys to js/firebase/firebase-config.js (see README).");
else currentUser().then(u => { if (u) go(); });

$("authForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!isConfigured) return show("Firebase is not configured yet. See README → Firebase setup.");
  const email = $("email").value.trim(), password = $("password").value;
  if (mode === "register") {
    const name = $("name").value.trim();
    if (name.length < 2) return show("Enter your name.");
    if (password.length < 8) return show("Use a password with at least 8 characters.");
    if (password !== $("confirm").value) return show("Passwords do not match.");
    run($("submitBtn"), async () => { await register(name, email, password); go(); });
  } else {
    run($("submitBtn"), async () => { await login(email, password); go(); });
  }
});
$("googleBtn").addEventListener("click", () => {
  if (!isConfigured) return show("Firebase is not configured yet. See README → Firebase setup.");
  run($("googleBtn"), async () => { await loginWithGoogle(); go(); });
});
$("resetLink")?.addEventListener("click", e => {
  e.preventDefault();
  const email = $("email").value.trim();
  if (!email) return show("Enter your email above, then select “Forgot password”.");
  if (!isConfigured) return show("Firebase is not configured yet. See README → Firebase setup.");
  run(e.target, async () => { await resetPassword(email); show("If an account exists for this email, a reset link is on its way.", true); });
});
