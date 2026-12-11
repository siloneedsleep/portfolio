import * as React from "react";
import { cn } from "@/lib/utils";

export interface TactileCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "article" | "aside";
  interactive?: boolean;
  elevated?: boolean;
  tone?: "default" | "accent" | "gold" | "danger";
}

export function TactileCard({
  as: Tag = "div",
  interactive = false,
  elevated = false,
  tone = "default",
  className,
  children,
  ...props
}: TactileCardProps) {
  return (
    <Tag
      className={cn(
        "relative rounded-xl border border-white/[0.08] border-t-white/[0.16] text-[#EDEDEF] transition-colors duration-200",
        elevated ? "bg-[#141722]/95" : "bg-[#11131A]/90",
        tone === "accent" && "border-t-[#B8A9FF]/45",
        tone === "gold" && "border-t-[#E2B95B]/45",
        tone === "danger" && "border-[#F43F5E]/20 border-t-[#F43F5E]/40",
        interactive &&
          "hover:border-white/[0.14] hover:border-t-white/[0.24] hover:bg-[#151822]",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export interface TactileButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  asChild?: boolean;
}

export function TactileButton({
  variant = "secondary",
  size = "md",
  asChild = false,
  className,
  children,
  ...props
}: TactileButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium tracking-[-0.01em] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.985] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-45",
    variant === "primary" &&
      "border border-white/20 bg-[#B8A9FF] text-[#08090D] hover:bg-[#C6B9FF]",
    variant === "secondary" &&
      "border border-white/[0.08] border-t-white/[0.16] bg-[#11131A] text-[#EDEDEF] hover:border-white/[0.14] hover:border-t-white/[0.24] hover:bg-[#171A24]",
    variant === "ghost" &&
      "border border-transparent bg-transparent text-[#8A8F98] hover:bg-white/[0.04] hover:text-[#EDEDEF]",
    variant === "danger" &&
      "border border-[#F43F5E]/25 bg-[#F43F5E]/[0.06] text-[#FDA4AF] hover:border-[#F43F5E]/55 hover:bg-[#F43F5E]/20 hover:text-white",
    size === "sm" && "h-8 px-3 text-xs",
    size === "md" && "h-10 px-4 text-sm",
    size === "lg" && "h-11 px-5 text-sm",
    className,
  );

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(
      children as React.ReactElement<{ className?: string }>,
      {
        className: cn(
          classes,
          (children.props as { className?: string }).className,
        ),
      },
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
