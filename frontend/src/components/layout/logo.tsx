import { cn } from "cn";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-[1.35rem] leading-none font-black font-stretch-[140%]", className)}>
      Ciolaflix
    </span>
  );
}
