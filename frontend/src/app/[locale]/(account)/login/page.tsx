import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/features/account/auth-shell";
import { LoginForm } from "@/features/account/login-form";
import { SwitchAuthLink } from "@/features/account/switch-auth-link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("login") };
}

export default async function LoginPage() {
  const [t, tNav] = await Promise.all([getTranslations("auth"), getTranslations("nav")]);
  return (
    <AuthShell
      page="login"
      title={t("loginTitle")}
      intro={t("loginIntro")}
      footer={
        <>
          {t("noAccount")} <SwitchAuthLink to="/signup">{tNav("signup")}</SwitchAuthLink>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
