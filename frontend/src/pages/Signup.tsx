import { isAxiosError } from "axios";
import { Mark } from "../components/Brand";
import { notifySession } from "../context/Session";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "motion/react";
import { useState } from "react";
import { signup } from "../lib/auth.service";

export default function Signup() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      await signup({
        name,
        email,
        password,
      });

      notifySession();
      navigate("/onboarding");
    } catch (err) {
      setError(
        (isAxiosError(err) && err.response?.data?.message) ||
          "Unable to continue. Please try again.",
      );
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
            Create an account
          </h1>
          <p className="text-sm text-muted-foreground">
            Start doing your best work, distraction-free
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSignup}>
          <div className="space-y-2">
            <label
              htmlFor="text"
              className="text-xs font-medium text-muted-foreground"
            >
              Full Name
            </label>
            <Input
              id="text"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="bg-white/5 border-white/10 h-11 px-4 text-sm focus-visible:ring-1 focus-visible:ring-primary/50"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-xs font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="email"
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
            <label
              htmlFor="password"
              className="text-xs font-medium text-muted-foreground"
            >
              Password
            </label>
            <Input
              id="password"
              type="password"
              required
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              placeholder="Enter a strong password..."
              className="bg-white/5 border-white/10 h-11 px-4 text-sm focus-visible:ring-1 focus-visible:ring-primary/50"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}
          <Button
            disabled={busy}
            type="submit"
            className="w-full h-11 mt-6 font-medium"
          >
            Continue
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground mt-8">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-foreground hover:underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
