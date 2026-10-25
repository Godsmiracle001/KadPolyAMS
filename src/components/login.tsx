"use client";
import { useState } from "react";
import {
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  BookOpen,
  CheckCircle2,
} from "lucide-react";
import { Button } from "./ui/button";
import { BrandLogo } from "./brand-logo";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error.message);
      window.location.href = `/${result.data.user.role.toLowerCase()}/${result.data.user.mustChangePassword ? "profile" : "dashboard"}`;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-layout">
      <section className="login-story">
        <div className="brand">
          <BrandLogo />
          <div>
            KADPOLY<span>ATTENDANCE MANAGEMENT</span>
          </div>
        </div>
        <div className="story-main">
          <span className="eyebrow">DEPARTMENT OF COMPUTER SCIENCE</span>
          <h1>
            Every class counts.
            <br />
            <em>Every student matters.</em>
          </h1>
          <p>
            A clearer picture of participation. A simpler way to manage
            attendance at Kaduna Polytechnic.
          </p>
          <div className="story-feature">
            <CheckCircle2 /> Accurate records, all in one place
          </div>
          <div className="story-feature">
            <BookOpen /> More time for teaching and learning
          </div>
          <div className="story-feature">
            <ShieldCheck /> Secure access for every role
          </div>
        </div>
        <footer>Kaduna Polytechnic · Kaduna, Nigeria</footer>
        <div className="story-circle" />
      </section>
      <main className="login-form-wrap">
        <div className="login-form">
          <span className="label-kicker">YOUR ACADEMIC WORKSPACE</span>
          <h2>Welcome back</h2>
          <p>Sign in to your attendance management account.</p>
          <form onSubmit={submit}>
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                placeholder="Enter your username"
                required
                maxLength={100}
              />
            </label>
            <label>
              Password
              <div className="password-field">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  maxLength={128}
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {error && (
              <div role="alert" className="alert danger">
                {error}
              </div>
            )}
            <Button className="login-submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in to your account"}
              <ArrowRight size={17} />
            </Button>
          </form>
          <div className="login-help">
            <ShieldCheck size={18} />
            <span>
              Use the credentials provided by your department.
              <br />
              Need access? Contact your departmental administrator.
            </span>
          </div>
          <small>Authorized users only. Your activity may be recorded.</small>
        </div>
        <footer>
          © {new Date().getFullYear()} Kaduna Polytechnic. All rights reserved.
        </footer>
      </main>
    </div>
  );
}
