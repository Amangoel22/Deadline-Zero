import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function PasswordInput({
  value,
  onChange,
  creating = false,
}: {
  value: string;
  onChange: (value: string) => void;
  creating?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const label = visible ? "Hide password" : "Show password";
  return (
    <div className="relative">
      <Input
        id="password"
        name="password"
        required
        type={visible ? "text" : "password"}
        autoComplete={creating ? "new-password" : "current-password"}
        autoCapitalize="none"
        spellCheck={false}
        minLength={creating ? 8 : undefined}
        maxLength={128}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={creating ? "At least 8 characters" : "••••••••"}
        className="h-11 border-white/10 bg-white/5 pl-4 pr-12 text-sm focus-visible:ring-1 focus-visible:ring-primary/50"
      />
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-controls="password"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-neutral-400 hover:text-primary focus-visible:outline-primary"
        onClick={() => setVisible((v) => !v)}
      >
        <Icon aria-hidden="true" size={18} />
      </button>
    </div>
  );
}
