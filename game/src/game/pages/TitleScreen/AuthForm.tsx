// Sign up (username + password + confirm, with a live "is it free?" check) or
// log in (username + password). Labels, autocomplete hints and errors are wired for
// password managers and screen readers.
import { useEffect, useId, useState, type FormEvent } from "react";
import { gameApi } from "../../gameApi";
import { DEFAULT_LOOK, type SantaLook } from "../../../interface/Look";
import SantaCustomizer from "./SantaCustomizer";

interface Props {
  busy: boolean;
  onSignUp: (name: string, password: string, look: SantaLook) => void;
  onLogin: (name: string, password: string) => void;
}

const NAME_RULE = /^[A-Za-z0-9_]{3,16}$/;
const MIN_PASSWORD = 6;

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-text placeholder:text-text-muted/70 focus:border-accent focus:outline-none";

export default function AuthForm({ busy, onSignUp, onLogin }: Props) {
  const [mode, setMode] = useState<"sign-up" | "login">("sign-up");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [touched, setTouched] = useState(false);
  /** Sign-up is two steps: the account, then dressing your Santa. */
  const [step, setStep] = useState<"account" | "look">("account");
  const [look, setLook] = useState<SantaLook>(DEFAULT_LOOK);
  const id = useId();

  const signingUp = mode === "sign-up";
  const nameValid = NAME_RULE.test(name);
  const passwordValid = password.length >= MIN_PASSWORD;
  const confirmValid = !signingUp || confirm === password;

  // live "is this name free?" check while signing up, debounced
  useEffect(() => {
    setAvailable(null);
    if (!signingUp || !nameValid) return;
    const t = setTimeout(() => {
      gameApi.usernameAvailable(name).then(setAvailable).catch(() => setAvailable(null));
    }, 350);
    return () => clearTimeout(t);
  }, [name, nameValid, signingUp]);

  const canSubmit = signingUp ? nameValid && available !== false && passwordValid && confirmValid : name.trim().length > 0 && password.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!canSubmit || busy) return;
    if (signingUp && step === "account") {
      setStep("look");
      return;
    }
    if (signingUp) onSignUp(name, password, look);
    else onLogin(name.trim(), password);
  };

  const switchTo = (next: "sign-up" | "login") => {
    setMode(next);
    setStep("account");
    setConfirm("");
    setTouched(false);
  };

  const nameHint = !signingUp
    ? null
    : name && !nameValid
      ? { tone: "text-danger", text: "3-16 letters, numbers or underscores." }
      : available === false
        ? { tone: "text-danger", text: "That name is taken." }
        : available
          ? { tone: "text-success", text: "Available!" }
          : { tone: "text-text-muted", text: "This is how other Santas and the leaderboard see you." };

  return (
    <div className="panel mt-5 px-4 py-4">
      <div role="tablist" aria-label="Account" className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-night-950/60 p-1">
        {(["sign-up", "login"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchTo(m)}
            className={`rounded-md py-1.5 text-sm font-semibold transition ${mode === m ? "bg-surface-raised text-text" : "text-text-muted hover:text-text"}`}
          >
            {m === "sign-up" ? "Sign up" : "Log in"}
          </button>
        ))}
      </div>

      {signingUp && step === "look" ? (
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <div>
            <h2 className="font-display text-xl font-bold leading-tight text-text">Dress your Santa</h2>
            <p className="mt-0.5 text-xs text-text-muted">Drag the preview to turn {name}. You can change this later.</p>
          </div>
          <SantaCustomizer value={look} onChange={setLook} />
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep("account")}
              disabled={busy}
              className="min-h-10 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-text-muted hover:text-text disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={busy || !canSubmit}
              className="min-h-10 flex-1 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong disabled:opacity-50"
            >
              {busy ? "Signing up..." : "Sign up and play"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <div>
            <label htmlFor={`${id}-name`} className="mb-1 block text-sm text-text-muted">
              Username
            </label>
            <input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={16}
              autoFocus
              autoComplete="username"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby={nameHint ? `${id}-name-hint` : undefined}
              className={inputClass}
            />
            {nameHint && (
              <p id={`${id}-name-hint`} className={`mt-1 text-xs ${nameHint.tone}`} aria-live="polite">
                {nameHint.text}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label htmlFor={`${id}-pw`} className="text-sm text-text-muted">
                Password
              </label>
              <button type="button" onClick={() => setShow((s) => !s)} className="text-xs text-text-muted hover:text-text" aria-pressed={show}>
                {show ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id={`${id}-pw`}
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={72}
              autoComplete={signingUp ? "new-password" : "current-password"}
              aria-invalid={touched && signingUp && !passwordValid}
              aria-describedby={signingUp ? `${id}-pw-hint` : undefined}
              className={inputClass}
            />
            {signingUp && (
              <p id={`${id}-pw-hint`} className={`mt-1 text-xs ${touched && !passwordValid ? "text-danger" : "text-text-muted"}`}>
                At least {MIN_PASSWORD} characters.
              </p>
            )}
          </div>

          {signingUp && (
            <div>
              <label htmlFor={`${id}-confirm`} className="mb-1 block text-sm text-text-muted">
                Confirm password
              </label>
              <input
                id={`${id}-confirm`}
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                maxLength={72}
                autoComplete="new-password"
                aria-invalid={touched && !confirmValid}
                aria-describedby={`${id}-confirm-hint`}
                className={inputClass}
              />
              {confirm && !confirmValid && (
                <p id={`${id}-confirm-hint`} className="mt-1 text-xs text-danger">
                  Passwords don't match.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !canSubmit}
            className="mt-1 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-night-950 shadow-lg hover:bg-accent-strong disabled:opacity-50"
          >
            {busy ? (signingUp ? "Signing up..." : "Logging in...") : signingUp ? "Next: dress your Santa" : "Log in and play"}
          </button>
        </form>
      )}
    </div>
  );
}
