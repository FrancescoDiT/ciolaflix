"use client";

import { SearchIcon, UsersIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/media/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import type { AdminUser } from "@/lib/api/types";
import { pageParam } from "@/lib/params";
import { AdminOnly, Forbidden } from "./admin-only";
import { useUsers } from "./use-users";

const PATH = "/admin/users";
const MAX_QUERY_LENGTH = 100;

function usersHref(query: string, page = 1) {
  const params = new URLSearchParams({ ...(query && { q: query }), ...(page > 1 && { page: String(page) }) });
  return params.size ? `${PATH}?${params}` : PATH;
}

function UserSearch({ query }: { query: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(usersHref(String(new FormData(event.currentTarget).get("q") ?? "").trim()));
  };
  return (
    <form role="search" aria-label={t("searchLabel")} onSubmit={submit} className="mt-7 flex max-w-xl flex-wrap gap-3">
      <Input
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        maxLength={MAX_QUERY_LENGTH}
        aria-label={t("searchLabel")}
        placeholder={t("searchLabel")}
        className="min-w-48 flex-1"
      />
      <Button type="submit" size="lg">
        <SearchIcon aria-hidden="true" />
        {t("search")}
      </Button>
      {query ? (
        <Button asChild variant="ghost" size="lg">
          <Link href={PATH}>{t("clear")}</Link>
        </Button>
      ) : null}
    </form>
  );
}

function UserTable({ users }: { users: AdminUser[] }) {
  const t = useTranslations("admin");
  const tLocale = useTranslations("locale");
  const format = useFormatter();
  const heading = "px-3 py-3 font-medium first:pl-0 last:pr-0";
  const cell = "px-3 py-4 first:pl-0 last:pr-0";
  return (
    <table aria-label={t("tableLabel")} className="w-full text-left">
      <thead className="border-b text-sm text-muted-foreground">
        <tr>
          <th scope="col" className={heading}>{t("user")}</th>
          <th scope="col" className={`${heading} max-sm:hidden`}>{t("role")}</th>
          <th scope="col" className={`${heading} max-md:hidden`}>{t("language")}</th>
          <th scope="col" className={`${heading} text-right`}>{t("createdAt")}</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {users.map((user) => (
          <tr key={user.id}>
            <th scope="row" className={`${cell} font-normal`}>
              <span className="block font-semibold">{`${user.firstName} ${user.lastName}`}</span>
              <span className="block text-sm break-all text-muted-foreground">{user.email}</span>
              {/* Su schermi stretti la colonna del ruolo non c'è: resta visibile chi è amministratore. */}
              {user.role === "admin" ? <span className="text-sm font-medium sm:hidden">{t("roles.admin")}</span> : null}
            </th>
            <td className={`${cell} max-sm:hidden ${user.role === "admin" ? "font-semibold" : ""}`}>{t(`roles.${user.role}`)}</td>
            <td className={`${cell} max-md:hidden`}>{tLocale(user.preferredLocale)}</td>
            <td className={`${cell} text-right whitespace-nowrap tabular-nums`}>
              <time dateTime={user.createdAt}>{format.dateTime(new Date(user.createdAt), { dateStyle: "medium" })}</time>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Users() {
  const t = useTranslations("admin");
  const params = useSearchParams();
  const query = (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const page = pageParam(params.get("page") ?? undefined);
  const { data, error, isPlaceholderData, refetch } = useUsers(query, page);

  // Il ruolo può essere stato tolto dopo l'apertura della sessione.
  if (error instanceof ApiError && error.code === "FORBIDDEN") return <Forbidden />;

  const results = () => {
    if (error) return <ErrorState onRetry={() => void refetch()} />;
    if (!data) return <Skeleton className="h-96 w-full" />;
    if (data.items.length === 0) return <EmptyState icon={UsersIcon} title={t("emptyTitle")} text={t("emptyText")} />;
    return (
      <div aria-busy={isPlaceholderData}>
        <p role="status" className="mb-3 text-muted-foreground">
          {t("count", { count: data.totalItems })}
        </p>
        <UserTable users={data.items} />
        <Pagination page={page} totalPages={data.totalPages} hrefFor={(target) => usersHref(query, target)} />
      </div>
    );
  };

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")}>
        <UserSearch query={query} />
      </PageHeader>
      <div className="page-gutter max-w-6xl">{results()}</div>
    </>
  );
}

export function UsersView() {
  return (
    <AdminOnly>
      <Users />
    </AdminOnly>
  );
}
