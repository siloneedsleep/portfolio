"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function GameModal({
  open,
  titleId,
  onCancel,
  dismissible = false,
  className,
  children,
}: {
  open: boolean;
  titleId: string;
  onCancel?: () => void;
  dismissible?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      try {
        el.showModal();
      } catch {
        el.setAttribute("open", "");
      }
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleCancel = (e: Event) => {
      if (!dismissible) {
        e.preventDefault();
        return;
      }
      onCancel?.();
    };
    const handleClose = () => {
      el.returnValue = "";
      if (dismissible) onCancel?.();
    };
    el.addEventListener("cancel", handleCancel);
    el.addEventListener("close", handleClose);
    return () => {
      el.removeEventListener("cancel", handleCancel);
      el.removeEventListener("close", handleClose);
    };
  }, [dismissible, onCancel]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={["mgame-dialog", className].filter(Boolean).join(" ")}
      {...({ closedby: dismissible ? "any" : "none" } as Record<string, string>)}
    >
      {children}
    </dialog>
  );
}
