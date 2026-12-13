import { isAxiosError } from "axios";
import PasswordInput from "../components/PasswordInput";
import { Mark } from "../components/Brand";
import { notifySession } from "../context/Session";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "motion/react";
import { useState } from "react";
import { authError, login } from "../lib/auth.service";

export default function Login() {
  const [error, setError] = useState("");
  const [rejected, setRejected] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setRejected(false);

    try {
      const account = await login({
        email,
        password,
      });

      notifySession();
      navigate("/dashboard", {
        replace: true,
        state: { authFlow: "login", expectedUser: account.id },
      });
    } catch (err) {
      setRejected(isAxiosError(err) && err.response?.status === 401);
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-view min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <Link to="/" className="absolute top-8 left-8 flex items-center gap-3">
        <Mark />
        <span className="font-semibold tracking-tight text-lg">
          Deadline Zero
        </span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold tracking-tight mb-2">
            Welcome back
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your details to sign in to your workspace
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleLogin}>
          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-xs font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="email"
              name="email"
              autoComplete="username"
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="bg-white/5 border-white/10 h-11 px-4 text-sm focus-visible:ring-1 focus-visible:ring-primary/50"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="text-xs font-medium text-muted-foreground"
              >
                Password
              </label>
              <Link
                to="/reset"
                className="text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            <PasswordInput value={password} onChange={setPassword} />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}
          {rejected && (
            <p className="text-sm text-neutral-300">
              Created your account before the password update?{" "}
              <Link className="text-primary underline" to="/reset">
                Set a new password
              </Link>{" "}
              to continue.
            </p>
          )}
          <Button
            disabled={busy}
            type="submit"
            className="w-full h-11 mt-6 font-medium"
          >
            {busy ? "Signing in…" : "Sign In"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground mt-8">
          Don't have an account?{" "}
          <Link
            to="/signup"
            className="text-foreground hover:underline underline-offset-4"
          >
            Sign up
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
