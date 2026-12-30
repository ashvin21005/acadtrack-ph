import { useState } from "react";
import { cloud } from "./cloud";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import "./auth.css";
export function Auth({ reset = false, finish = () => {} }) {
  const [mode, set] = useState(reset ? "Change password" : "Sign in"),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  const login = mode === "Sign in",
    forgot = mode === "Reset password",
    signup = mode === "Register";
  const [visible, show] = useState(false);
  const [revealConfirm, toggleConfirm] = useState(false);
  const [mismatch, warn] = useState(false);
  const switchTo = (next: string) => {
    set(next);
    show(false);
    toggleConfirm(false);
    warn(false);
    note("");
  };
  const title = reset
    ? "Set a new password"
    : forgot
      ? "Reset password"
      : signup
        ? "Create your account"
        : "Welcome back";
  const subtitle = reset
    ? "Choose a password with at least 8 characters."
    : forgot
      ? "Enter your email to get a password reset link."
      : signup
        ? "Create a student account to start planning."
        : "Sign in to your AcadTrack PH account.";
  return (
    <div className="access">
      <div className="access-panel">
        <div className="access-campus">
          <div className="access-logo">
            <img src="/book.svg" alt="" width="36" height="36" />
            AcadTrack PH
          </div>
          <div className="access-headline">
            Your semester,
            <br />
            <i>in focus.</i>
          </div>
          <img className="access-landscape" alt="" src="/campus.svg" />
        </div>
        <form
          className="access-form"
          aria-label={mode}
          onInput={(e) => {
            if (!signup) return;
            const values = new FormData(e.currentTarget);
            warn(
              !!values.get("confirm") &&
                values.get("confirm") !== values.get("password"),
            );
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            note("");
            const f = new FormData(e.currentTarget),
              email = String(f.get("email")),
              password = String(f.get("password")),
              auth = cloud!.auth;
            try {
              if (signup && password !== f.get("confirm")) {
                warn(true);
                e.currentTarget
                  .querySelector<HTMLInputElement>("#access-confirm")
                  ?.focus();
                return;
              }
              const result = reset
                ? await auth.updateUser({ password })
                : login
                  ? await auth.signInWithPassword({ email, password })
                  : forgot
                    ? await auth.resetPasswordForEmail(email, {
                        redirectTo: location.origin + "/?reset=1",
                      })
                    : await auth.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: location.origin },
                      });
              if (result.error) throw result.error;
              if (reset) {
                history.replaceState(null, "", "/");
                finish();
              } else if (forgot)
                note("Check your email for a password reset link.");
              else if (
                signup &&
                !("session" in result.data && result.data.session)
              )
                note(
                  "No session yet. Check your email for a confirmation link or sign in if you already have an account.",
                );
            } catch (e: any) {
              note(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {!reset && (
            <div>
              <label htmlFor="access-email">Email address</label>
              <div className="access-field">
                <Mail size={19} aria-hidden="true" />
                <input
                  id="access-email"
                  autoComplete="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>
          )}
          {!forgot && (
            <div>
              <div className="access-row">
                <label htmlFor="access-password">
                  {reset ? "New password" : "Password"}
                </label>
                {login && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => switchTo("Reset password")}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="access-field">
                <LockKeyhole size={19} aria-hidden="true" />
                <input
                  key={mode}
                  id="access-password"
                  type={visible ? "text" : "password"}
                  name="password"
                  autoComplete={login ? "current-password" : "new-password"}
                  placeholder={
                    login ? "Enter your password" : "At least 8 characters"
                  }
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => show(!visible)}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
          )}
          {signup && (
            <div>
              <div className="access-row">
                <label htmlFor="access-confirm">Confirm password</label>
              </div>
              <div className="access-field">
                <LockKeyhole size={19} aria-hidden="true" />
                <input
                  id="access-confirm"
                  name="confirm"
                  type={revealConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  required
                  aria-invalid={mismatch}
                  aria-describedby={mismatch ? "password-warning" : undefined}
                />
                <button
                  type="button"
                  aria-label={
                    revealConfirm ? "Hide confirmation" : "Show confirmation"
                  }
                  onClick={() => toggleConfirm(!revealConfirm)}
                >
                  {revealConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {mismatch && (
                <p
                  id="password-warning"
                  role="alert"
                  className="access-message"
                >
                  Passwords do not match. Please re-enter your password.
                </p>
              )}
            </div>
          )}
          {msg && (
            <p className="access-message" role="alert">
              {msg}
            </p>
          )}
          <button className="access-submit" type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : login
                ? "Sign in"
                : signup
                  ? "Create account"
                  : forgot
                    ? "Send reset link"
                    : "Save password"}{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          {!reset && (
            <>
              {!forgot && import.meta.env.VITE_GOOGLE_LOGIN === "true" && (
                <button
                  className="access-google"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    cloud!.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: location.origin },
                    })
                  }
                >
                  Continue with Google
                </button>
              )}
              <div className="access-switch">
                {login
                  ? "New to AcadTrack PH? "
                  : signup
                    ? "Already have an account? "
                    : ""}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchTo(login ? "Register" : "Sign in")}
                >
                  {login
                    ? "Create account"
                    : forgot
                      ? "Back to sign in"
                      : "Sign in"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
