import type { useTranslations } from "next-intl";
import { z } from "zod";

/** Limits from the contract. A test compares them with contracts/openapi.yaml. */
export const LIMITS = { email: 254, passwordMin: 8, passwordMaxBytes: 72, name: 80 } as const;

type Translate = ReturnType<typeof useTranslations<"validation">>;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

const emailField = (t: Translate) =>
  z
    .string()
    .trim()
    .min(1, t("required"))
    .max(LIMITS.email, t("tooLong", { max: LIMITS.email }))
    .pipe(z.email(t("email")));

const nameField = (t: Translate) =>
  z
    .string()
    .trim()
    .min(1, t("required"))
    .max(LIMITS.name, t("tooLong", { max: LIMITS.name }));

// BCrypt considers only the first 72 bytes: an accented letter takes two.
const fitsBcrypt = (value: string) => byteLength(value) <= LIMITS.passwordMaxBytes;

export const loginSchema = (t: Translate) =>
  z.object({
    email: emailField(t),
    password: z.string().min(1, t("required")).refine(fitsBcrypt, t("passwordMax")),
    rememberMe: z.boolean(),
  });

export const profileSchema = (t: Translate) => z.object({ firstName: nameField(t), lastName: nameField(t) });

export const signupSchema = (t: Translate) =>
  profileSchema(t).extend({
    email: emailField(t),
    password: z
      .string()
      .min(1, t("required"))
      .min(LIMITS.passwordMin, t("passwordMin", { min: LIMITS.passwordMin }))
      .refine(fitsBcrypt, t("passwordMax")),
  });

export type LoginValues = z.infer<ReturnType<typeof loginSchema>>;
export type SignupValues = z.infer<ReturnType<typeof signupSchema>>;
export type ProfileValues = z.infer<ReturnType<typeof profileSchema>>;
