import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageMessage } from "@/components/feedback/page-message";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notFound");
  return { title: t("title") };
}

export default function NotFound() {
  const t = useTranslations();
  return (
    <PageMessage
      figure="notFound"
      title={t("notFound.title")}
      text={t("notFound.text")}
      action={
        <Button asChild>
          <Link href="/">{t("common.backHome")}</Link>
        </Button>
      }
    />
  );
}
