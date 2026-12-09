import { LoaderCircle } from "lucide-react";

/** Spinning indicator for pending button/action states. */
export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <LoaderCircle
      size={size}
      aria-hidden="true"
      className={`animate-spin ${className}`}
    />
  );
}
