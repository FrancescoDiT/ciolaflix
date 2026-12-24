import type { useTranslations } from "next-intl";
import { z } from "zod";

// zod would try eval, which the site's policy forbids and the browser reports.
z.config({ jitless: true });

/** Limits from the contract. A test compares them with contracts/openapi.yaml. */
const LIMITS = { email: 254, passwordMin: 8, passwordMaxBytes: 72, name: 80 } as const;

type Translate = ReturnType<typeof useTranslations<"validation">>;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

const emailField = (t: Translate, pattern?: RegExp) =>
  z
    .string()
    .trim()
    .min(1, t("required"))
    .max(LIMITS.email, t("tooLong", { max: LIMITS.email }))
    .pipe(z.email({ pattern, error: t("email") }));

const nameField = (t: Translate) =>
  z
    .string()
    .trim()
    .min(1, t("required"))
    .max(LIMITS.name, t("tooLong", { max: LIMITS.name }));

// BCrypt considers only the first 72 bytes: an accented letter takes two.
const fitsBcrypt = (value: string) => byteLength(value) <= LIMITS.passwordMaxBytes;

const currentPasswordField = (t: Translate) => z.string().min(1, t("required")).refine(fitsBcrypt, t("passwordMax"));

const newPasswordField = (t: Translate) =>
  z
    .string()
    .min(1, t("required"))
    .min(LIMITS.passwordMin, t("passwordMin", { min: LIMITS.passwordMin }))
    .refine(fitsBcrypt, t("passwordMax"));

export const loginSchema = (t: Translate) =>
  z.object({
    // As loose as the server: an administrator can be admin@localhost. For a new user it would let through a mistyped domain.
    email: emailField(t, z.regexes.html5Email),
    password: currentPasswordField(t),
    rememberMe: z.boolean(),
  });

export const profileSchema = (t: Translate) => z.object({ firstName: nameField(t), lastName: nameField(t) });

export const setPasswordSchema = (t: Translate) => z.object({ password: newPasswordField(t) });

export const createUserSchema = (t: Translate) =>
  profileSchema(t).extend({ email: emailField(t), password: newPasswordField(t), role: z.enum(["user", "admin"]) });

export const changePasswordSchema = (t: Translate) =>
  z.object({ currentPassword: currentPasswordField(t), newPassword: newPasswordField(t) });

export const deleteAccountSchema = (t: Translate) => z.object({ password: currentPasswordField(t) });

export type LoginValues = z.infer<ReturnType<typeof loginSchema>>;
export type ProfileValues = z.infer<ReturnType<typeof profileSchema>>;
export type SetPasswordValues = z.infer<ReturnType<typeof setPasswordSchema>>;
export type CreateUserValues = z.infer<ReturnType<typeof createUserSchema>>;
export type ChangePasswordValues = z.infer<ReturnType<typeof changePasswordSchema>>;
export type DeleteAccountValues = z.infer<ReturnType<typeof deleteAccountSchema>>;
