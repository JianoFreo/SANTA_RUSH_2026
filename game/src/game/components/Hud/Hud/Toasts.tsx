import type { Toast } from "../../../../interface/Game";

const TONE: Record<Toast["tone"], string> = {
  info: "border-line",
  success: "border-success/60",
  warning: "border-danger/60",
};

const DOT: Record<Toast["tone"], string> = {
  info: "bg-accent",
  success: "bg-success",
  warning: "bg-danger",
};

export default function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="absolute inset-x-0 top-4 flex flex-col items-center gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`panel flex max-w-md animate-toast-in items-center gap-2.5 px-4 py-2 text-sm ${TONE[t.tone]}`}>
          <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[t.tone]}`} aria-hidden />
          {t.text}
        </div>
      ))}
    </div>
  );
}
