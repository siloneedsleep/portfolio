import { Check } from "lucide-react";

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-enter fixed bottom-6 left-1/2 z-50 flex items-center gap-2 rounded-full border border-white/12 border-t-white/20 bg-zinc-950/90 px-4 py-2 font-mono text-xs text-zinc-100 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl"
    >
      <Check className="h-3.5 w-3.5 shrink-0 text-[#22c55e]" strokeWidth={2} />
      <span className="whitespace-nowrap">{message}</span>
    </div>
  );
}
