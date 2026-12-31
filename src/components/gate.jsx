
import { useEffect, useState } from "react";
import App from "../App.jsx";
import { supabase } from "../lib/supabase.js";

export default function Gate() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [guest, setGuest] = useState(false);
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data?.session || null);
      setReady(true);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_event, next) => {
        setSession(next || null);
        setReady(true);

        if (next) {
          setGuest(false);
          setPassword("");
          setMessage("");
        }
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const login = {
        email: email.trim(),
        password
      };

      const { data, error } =
        mode === "signup"
          ? await supabase.auth.signUp({
              ...login,
              options: {
                emailRedirectTo: window.location.origin
              }
            })
          : await supabase.auth.signInWithPassword(login);

      if (error) throw error;

      if (mode === "signup" && !data.session) {
        setMessage(
          "Check your email for the confirmation link, then come back to sign in."
        );
      }
    } catch (error) {
      setMessage(
        error.message || "Couldn't sign you in. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setMessage("");

    try {
      const { error } =
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.location.origin
          }
        });

      if (error) throw error;
    } catch (error) {
      setMessage(error.message || "Google sign-in failed.");
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="wrap">
        <p className="empty">Loading…</p>
      </div>
    );
  }

  if (session || guest) {
    return <App onSignIn={() => setGuest(false)} />;
  }

  return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <h1 className="logo">
        <span>Saved!</span>
      </h1>

      <p className="sub">Save a post. Find the place. 📍</p>

      <section
        className="card auth-card"
        style={{ textAlign: "left", marginTop: 24 }}
      >
        <h2>
          {mode === "login"
            ? "Welcome back 👋"
            : "Create your account ✨"}
        </h2>

        <p className="hint">
          Sign in to sync your saved cards across devices.
        </p>

        <button
          className="google-button"
          type="button"
          disabled={busy}
          onClick={google}
        >
          Continue with Google
        </button>

        <div className="auth-divider">
          or continue with email
        </div>

        <form onSubmit={submit}>
          <label className="auth-label" htmlFor="email">
            Email
          </label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />

          <label className="auth-label" htmlFor="password">
            Password
          </label>

          <input
            id="password"
            type="password"
            autoComplete={
              mode === "signup"
                ? "new-password"
                : "current-password"
            }
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
          />

          {message && (
            <p className="auth-error" role="alert">
              {message}
            </p>
          )}

          <button
            className="pri auth-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? "Please wait…"
              : mode === "login"
              ? "Sign in"
              : "Create account"}
          </button>
        </form>

        <button
          className="auth-switch"
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setMessage("");
          }}
        >
          {mode === "login"
            ? "New here? Create an account"
            : "Already have an account? Sign in"}
        </button>
      </section>

      <button
        type="button"
        style={{ width: "100%" }}
        onClick={() => setGuest(true)}
      >
        Continue as guest
      </button>

      <p className="hint">
        Guest saves stay in this browser only.
      </p>
    </div>
  );
}
