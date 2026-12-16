"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";

export interface AnimatedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
}

interface AnimatedTabsProps<T extends string> {
  items: ReadonlyArray<AnimatedTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
}

export function AnimatedTabs<T extends string>({
  items,
  activeId,
  onChange,
  layoutId,
  className = "",
}: AnimatedTabsProps<T>) {
  return (
    <div
      className={`liquid-glass-subtle inline-flex flex-wrap items-center gap-1 rounded-xl p-1 ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98] ${
              isActive ? "text-[#F4F5F7]" : "text-[#8A8F98] hover:text-[#D5D7DE]"
            }`}
          >
            {isActive ? (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="liquid-glass-pill absolute inset-0 rounded-lg"
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5 leading-none">
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined ? (
                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#B8A9FF]">
                  {item.badge}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
