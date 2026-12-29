import type { SimpleIcon as SimpleIconType } from "simple-icons";

interface SimpleIconProps {
  icon: SimpleIconType;
  className?: string;
}

export function SimpleIcon({ icon, className = "h-4 w-4" }: SimpleIconProps) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d={icon.path} />
    </svg>
  );
}
