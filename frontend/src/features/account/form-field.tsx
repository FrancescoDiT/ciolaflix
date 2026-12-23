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
          <button
            type="button"
            onClick={() => setIsRevealed((current) => !current)}
            aria-label={t(isRevealed ? "hidePassword" : "showPassword")}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {isRevealed ? <EyeOffIcon aria-hidden="true" className="size-5" /> : <EyeIcon aria-hidden="true" className="size-5" />}
          </button>
        ) : null}
      </div>
      {message ? (
        <p id={messageId} className={error ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Errore che riguarda l'intero modulo. */
export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/60 bg-destructive/10 px-4 py-3 font-medium">
      {message}
    </p>
  );
}
