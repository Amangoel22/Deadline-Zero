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
        Contact the site operator to verify your identity and receive a
        single-use code. It expires after 15 minutes.
      </p>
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
