import { TelescopeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations();
  return (
    <div className="page-gutter flex min-h-[70svh] flex-col items-center justify-center gap-4 pt-24 text-center">
      <TelescopeIcon aria-hidden="true" className="size-12 text-muted-foreground" />
      <h1 className="font-display text-5xl leading-none font-black tracking-tight sm:text-7xl">{t("notFound.title")}</h1>
      <p className="max-w-md text-lg text-muted-foreground">{t("notFound.text")}</p>
      <Button asChild variant="brand" size="lg" className="mt-3">
        <Link href="/">{t("common.backHome")}</Link>
      </Button>
    </div>
  );
}
