"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Drawer } from "vaul";
import { X } from "lucide-react";

interface MoonysResponsiveDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function MoonysResponsiveDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-lg",
}: MoonysResponsiveDrawerProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
          <Drawer.Content
            data-lenis-prevent
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-3xl border border-white/[0.08] border-t-white/[0.16] bg-[#0D0F17]/95 text-[#EDEDEF] shadow-2xl backdrop-blur-2xl outline-none"
          >
            <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/20" />
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-5 pb-3 pt-3">
              <div className="min-w-0">
                <Drawer.Title className="truncate text-base font-semibold tracking-[-0.02em] text-[#F4F5F7]">
                  {title}
                </Drawer.Title>
                {subtitle ? (
                  <Drawer.Description className="mt-0.5 text-xs text-[#8A8F98]">
                    {subtitle}
                  </Drawer.Description>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Đóng"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#8A8F98] transition hover:text-[#EDEDEF] active:scale-[0.98]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-8 pt-4">{children}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[86dvh] overflow-y-auto rounded-2xl border border-white/[0.08] border-t-white/[0.16] bg-[#0F111A]/95 p-6 text-[#EDEDEF] shadow-[0_24px_80px_rgba(0,0,0,0.7)] backdrop-blur-2xl`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-white/[0.07] pb-3.5">
          <div className="min-w-0">
            <h3 className="text-base font-semibold tracking-[-0.02em] text-[#F4F5F7]">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[#8A8F98]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#8A8F98] transition hover:text-[#EDEDEF] active:scale-[0.98]"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
