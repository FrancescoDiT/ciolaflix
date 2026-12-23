"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormFieldProps = ComponentProps<"input"> & { label: string; hint?: string; error?: string };

export function FormField({ label, hint, error, type = "text", ...props }: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const t = useTranslations("auth");
  const [isRevealed, setIsRevealed] = useState(false);
  const isPassword = type === "password";
  const message = error ?? hint;
  const RevealIcon = isRevealed ? EyeOffIcon : EyeIcon;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          {...props}
          id={id}
          type={isPassword && isRevealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={isPassword ? "pr-12" : undefined}
        />
        {isPassword ? (
          // The name stays the same: aria-pressed says whether the password is visible.
          <button
            type="button"
            onClick={() => setIsRevealed((current) => !current)}
            aria-pressed={isRevealed}
            aria-label={t("showPassword", { field: label.toLowerCase() })}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md text-muted-foreground -outline-offset-3 hover:text-foreground aria-pressed:text-foreground"
          >
            <RevealIcon aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </div>
      {message ? (
        <p id={messageId} className={error ? "font-medium text-destructive" : "text-muted-foreground"}>
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** The button that was pressed is at the end of the form, which can be taller than the screen. */
const showOnScreen = (alert: HTMLElement | null) => alert?.scrollIntoView({ block: "nearest" });

/** Error that concerns the whole form. */
export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p ref={showOnScreen} role="alert" className="rounded-md border-2 border-destructive px-4 py-3 font-medium">
      {message}
    </p>
  );
}
