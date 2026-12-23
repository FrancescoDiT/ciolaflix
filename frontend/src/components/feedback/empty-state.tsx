import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = { icon?: LucideIcon; title: string; text?: string; action?: ReactNode; className?: string };

export function EmptyState({ icon: Icon, title, text, action, className }: EmptyStateProps) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-14 text-center", className)}>
      {Icon ? <Icon aria-hidden="true" className="size-10 text-muted-foreground" /> : null}
      <h2 className="font-display text-3xl leading-none font-extrabold tracking-tight">{title}</h2>
      {text ? <p className="text-muted-foreground">{text}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
