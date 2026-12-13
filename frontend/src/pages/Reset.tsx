import { notifySession } from "../context/Session";
import api from "../lib/api";
import { useState } from "react";
import { Link } from "react-router-dom";
export default function Reset() {
  const [error, setError] = useState(false);
  return (
    <form
      className="mx-auto mt-24 rounded-2xl border bg-card max-w-md space-y-5 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api.post(
            "/auth/reset",
            Object.fromEntries(new FormData(e.currentTarget)),
          );
          notifySession();
          location.replace("/login");
        } catch {
          setError(true);
        }
      }}
    >
      <h1 className="text-2xl">Reset password</h1>
      <p>
        Ask the person who set up your workspace for a recovery code. Share your
        account email through your usual support channel. After verifying your
        identity, they can issue a single-use code valid for 15 minutes. No
        automated email is sent.
      </p>
      {import.meta.env.VITE_RECOVERY_CONTACT?.trim() && (
        <p className="break-words">
          Support contact · {import.meta.env.VITE_RECOVERY_CONTACT.trim()}
        </p>
      )}
      <input
        required
        className="w-full border p-3"
        name="code"
        placeholder="Recovery code"
        autoComplete="one-time-code"
      />
      <input
        required
        className="w-full border p-3"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={128}
        placeholder="Enter a strong password..."
      />
      {error && (
        <p role="alert">Reset failed. Check your code or request a new one.</p>
      )}
      <button className="action-primary">Reset password</button>{" "}
      <Link className="action-secondary" to="/login">
        Sign in
      </Link>
    </form>
  );
}
