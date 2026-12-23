"use client";

import { cn } from "cn";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

/**
 * Button of an action that takes time. While it is off it is not `disabled`: the browser would take the focus away from whoever has
 * just pressed it with the keyboard. Refusing the click also stops the Enter key in the fields of its form.
 */
export function ActionButton({ isOff, onClick, className, ...props }: ComponentProps<typeof Button> & { isOff: boolean }) {
  return (
    <Button
      {...props}
      aria-disabled={isOff}
      onClick={(event) => (isOff ? event.preventDefault() : onClick?.(event))}
      className={cn("aria-disabled:pointer-events-none aria-disabled:opacity-50", className)}
    />
  );
}
