import type { ReactNode } from "react";
import { Badge } from "../ui/badge";

type Tone = "neutral" | "accent" | "positive" | "warning" | "negative";

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <Badge tone={tone}>{children}</Badge>;
}
