import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/features/account/auth-shell";
import { SignupForm } from "@/features/account/signup-form";
import { SwitchAuthLink } from "@/features/account/switch-auth-link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("signup") };
}

export default async function SignupPage() {
  const [t, tNav] = await Promise.all([getTranslations("auth"), getTranslations("nav")]);
  return (
    <AuthShell
      page="signup"
      title={t("signupTitle")}
      intro={t("signupIntro")}
      footer={
        <>
          {t("hasAccount")} <SwitchAuthLink to="/login">{tNav("login")}</SwitchAuthLink>
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
