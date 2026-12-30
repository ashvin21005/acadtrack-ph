import { useState } from "react";
import { cloud } from "./cloud";
import { Button } from "./components/ui/button";
export function Auth({ reset = false, finish = () => {} }) {
  const [mode, set] = useState(reset ? "Change password" : "Sign in"),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  const login = mode === "Sign in",
    forgot = mode === "Reset password",
    signup = mode === "Register";
  return (
    <div className="splash">
      <form
        className="card auth"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          note("");
          const f = new FormData(e.currentTarget),
            email = String(f.get("email")),
            password = String(f.get("password")),
            auth = cloud!.auth;
          try {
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
            } else if (!login) note("Check your email for the next step.");
          } catch (e: any) {
            note(e.message);
          } finally {
            wait(false);
          }
        }}
      >
        <img src="/book.svg" width="44" />
        <h1>AcadTrack PH</h1>
        <p>One workspace for your semester.</p>
        <h2>{mode}</h2>
        {!reset && (
          <label>
            Email
            <input name="email" type="email" required />
          </label>
        )}
        {!forgot && (
          <label>
            Password
            <input type="password" name="password" minLength={8} required />
          </label>
        )}
        <Button disabled={busy}>{mode}</Button>
        {msg && <p role="alert">{msg}</p>}
        {!reset && (
          <>
            {import.meta.env.VITE_GOOGLE_LOGIN === "true" && (
              <button
                type="button"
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
            {["Sign in", "Register", "Reset password"]
              .filter((x) => x !== mode)
              .map((x) => (
                <button
                  type="button"
                  key={x}
                  onClick={() => {
                    set(x);
                    note("");
                  }}
                >
                  {x}
                </button>
              ))}
          </>
        )}
      </form>
    </div>
  );
}
