"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/use-error-message";
import { ActionButton } from "./action-button";

export function OtherDevices() {
  const t = useTranslations("settings");
  const errorMessage = useErrorMessage();
  const logout = useMutation({
    mutationFn: () => unwrap(api.DELETE("/me/sessions/others", { params: csrf })),
    onSuccess: () => toast.success(t("devicesLoggedOut")),
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <ActionButton variant="outline" isOff={logout.isPending} onClick={() => logout.mutate()} className="max-w-full whitespace-normal">
      {t("logoutDevices")}
    </ActionButton>
  );
}
