import { cn } from "cn";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("text-brand font-display text-3xl leading-none font-black tracking-tight", className)}>
      Ciolaflix
    </span>
  );
}
