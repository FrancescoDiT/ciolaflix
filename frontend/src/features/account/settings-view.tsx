"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { TmdbCredits } from "@/features/catalog/tmdb-credits";
import { announceSessionEnd } from "@/features/session/other-tabs";
import { useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/query-keys";
import { DeleteAccount } from "./delete-account";
import { NameForm } from "./name-form";
import { OtherDevices } from "./other-devices";
import { PasswordForm } from "./password-form";
import { Preferences } from "./preferences";
import { ProtectedPage } from "./protected-page";

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-x-16 gap-y-6 py-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-14">
      <div>
        <h2 id={id} className="heading-section text-balance">
          {title}
        </h2>
        <p className="mt-3 max-w-md text-pretty text-muted-foreground">{text}</p>
      </div>
      <div className="lg:max-w-[44rem]">{children}</div>
    </section>
  );
}

/** Leaves the page as a guest, with nothing about the deleted account in memory. */
function useLeaveAfterDeletion() {
  const t = useTranslations("settings");
  const queryClient = useQueryClient();
  const router = useRouter();
  const [hasLeft, setHasLeft] = useState(false);

  const leave = async () => {
    // First of all, because ProtectedPage would lead a guest to the login page.
    setHasLeft(true);
    announceSessionEnd();
    await queryClient.cancelQueries();
    queryClient.removeQueries({ queryKey: queryKeys.me });
    queryClient.setQueryData(queryKeys.session, null);
    // It holds what was sent: names, email and passwords.
    queryClient.getMutationCache().clear();
    router.replace("/");
    toast.success(t("deleted"));
  };

  return { hasLeft, leave };
}

export function SettingsView() {
  const t = useTranslations("settings");
  const { hasLeft, leave } = useLeaveAfterDeletion();
  if (hasLeft) return null;
  return (
    <ProtectedPage>
      {(user) => (
        <>
          <PageHeader title={t("title")} figure="sliders" />
          <div className="page-gutter -mt-10 divide-y-2 divide-card">
            <Section title={t("account")} text={t("accountText")}>
              <NameForm user={user} />
            </Section>
            <Section title={t("preferences")} text={t("preferencesText")}>
              <Preferences />
            </Section>
            <Section title={t("password")} text={t("passwordText")}>
              <PasswordForm email={user.email} />
            </Section>
            <Section title={t("devices")} text={t("devicesText")}>
              <OtherDevices />
            </Section>
            {/* The server refuses the deletion of an administrator. */}
            {user.role === "admin" ? null : (
              <Section title={t("deletion")} text={t("deletionText")}>
                <DeleteAccount onDeleted={() => void leave()} />
              </Section>
            )}
          </div>
          <TmdbCredits />
        </>
      )}
    </ProtectedPage>
  );
}
