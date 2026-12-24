"use client";

import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, type FormEvent } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/media/pagination";
import { CountUp } from "@/components/react-bits/count-up";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import type { AdminUser, UserRole } from "@/lib/api/types";
import { MAX_QUERY_LENGTH, pageParam } from "@/lib/params";
import { canManage } from "@/lib/roles";
import { AdminOnly, Forbidden } from "./admin-only";
import { CreateUser } from "./create-user";
import { UserActions } from "./user-actions";
import { useUsers } from "./use-users";

const PATH = "/admin/users";

function usersHref(query: string, page = 1) {
  const params = new URLSearchParams({ ...(query && { q: query }), ...(page > 1 && { page: String(page) }) });
  return params.size ? `${PATH}?${params}` : PATH;
}

function UserSearch({ query }: { query: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const searched = useRef(query);

  // The field follows the address, for example when going back, but what is typed after a search has started is not overwritten.
  // It is always the same element, or it would lose the focus at every search.
  useEffect(() => {
    if (searched.current === query || !inputRef.current) return;
    searched.current = query;
    inputRef.current.value = query;
  }, [query]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    searched.current = inputRef.current?.value.trim() ?? "";
    router.push(usersHref(searched.current));
  };
  return (
    <form role="search" aria-label={t("searchLabel")} onSubmit={submit} className="flex max-w-2xl grow basis-80 flex-wrap gap-3">
      <Input
        ref={inputRef}
        type="search"
        name="q"
        defaultValue={query}
        maxLength={MAX_QUERY_LENGTH}
        aria-label={t("searchLabel")}
        placeholder={t("searchLabel")}
        className="min-w-56 flex-1"
      />
      <Button type="submit">
        <SearchIcon aria-hidden="true" />
        {t("search")}
      </Button>
      {query ? (
        <Button asChild variant="outline">
          {/* The link goes away with the search. With the focus on the field a phone would open its keyboard. */}
          <Link href={PATH} onClick={() => document.querySelector("main")?.focus({ preventScroll: true })}>
            {t("clear")}
          </Link>
        </Button>
      ) : null}
    </form>
  );
}

/** A solid label for administrators, plain text for everyone else: the word is always there. */
function Role({ role }: { role: AdminUser["role"] }) {
  const t = useTranslations("admin");
  const label = t(`roles.${role}`);
  if (role === "user") return label;
  return <span className="inline-block rounded-sm bg-foreground px-2.5 py-0.5 font-semibold text-background">{label}</span>;
}

/** On phones the details of a user go under the name, in one column beside the actions. */
function UserTable({ users, myRole }: { users: AdminUser[]; myRole: UserRole }) {
  const t = useTranslations("admin");
  const tLocale = useTranslations("locale");
  const format = useFormatter();
  const heading = "px-4 py-3 font-semibold first:pl-0 last:pr-0";
  const cell = "px-4 py-4 first:pl-0 last:pr-0";
  const date = (user: AdminUser) => (
    <time dateTime={user.createdAt}>{format.dateTime(new Date(user.createdAt), { dateStyle: "medium" })}</time>
  );
  return (
    <table aria-label={t("tableLabel")} className="w-full text-left">
      <thead className="border-b-2 text-muted-foreground max-sm:sr-only">
        <tr>
          <th scope="col" className={heading}>{t("user")}</th>
          <th scope="col" className={`${heading} max-sm:hidden`}>{t("role")}</th>
          <th scope="col" className={`${heading} max-md:hidden`}>{t("language")}</th>
          <th scope="col" className={`${heading} text-right max-sm:hidden`}>{t("createdAt")}</th>
          <th scope="col" className={heading}>
            <span className="sr-only">{t("actions")}</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y-2 divide-card">
        {users.map((user) => (
          <tr key={user.id}>
            <th scope="row" className={`${cell} font-normal`}>
              <span className="block text-lg leading-snug font-semibold">{`${user.firstName} ${user.lastName}`}</span>
              <span className="block break-all text-muted-foreground">{user.email}</span>
              <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 sm:hidden">
                <Role role={user.role} />
                <span>{tLocale(user.preferredLocale)}</span>
                <span>
                  {t("createdAt")} {date(user)}
                </span>
              </span>
            </th>
            <td className={`${cell} max-sm:hidden`}>
              <Role role={user.role} />
            </td>
            <td className={`${cell} max-md:hidden`}>{tLocale(user.preferredLocale)}</td>
            <td className={`${cell} text-right whitespace-nowrap tabular-nums max-sm:hidden`}>{date(user)}</td>
            <td className={`${cell} w-px`}>{canManage(myRole, user.role) ? <UserActions user={user} /> : null}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Users({ myRole }: { myRole: UserRole }) {
  const t = useTranslations("admin");
  const tCatalog = useTranslations("catalog");
  const params = useSearchParams();
  const query = (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const page = pageParam(params.get("page") ?? undefined);
  const { data, error, isPlaceholderData, refetch } = useUsers(query, page);

  // The role may have been removed after the session was opened.
  if (error instanceof ApiError && error.code === "FORBIDDEN") return <Forbidden />;

  const results = () => {
    if (error) return <ErrorState isMain onRetry={() => void refetch()} />;
    if (!data) return <Skeleton className="h-96 w-full" />;
    // The page of the answer, not of the address: while the next one loads, the previous one is still on screen.
    if (data.items.length === 0 && data.page > 1) {
      return (
        <EmptyState
          figure="user"
          title={t("emptyPageTitle")}
          text={tCatalog("emptyText")}
          action={
            <Button asChild>
              <Link href={usersHref(query)}>{tCatalog("firstPage")}</Link>
            </Button>
          }
        />
      );
    }
    if (data.items.length === 0) return <EmptyState figure="search" title={t("emptyTitle")} text={t("emptyText")} />;
    return (
      <div aria-busy={isPlaceholderData} className={cn(isPlaceholderData && "opacity-60")}>
        <UserTable users={data.items} myRole={myRole} />
        <Pagination page={page} totalPages={data.totalPages} hrefFor={(target) => usersHref(query, target)} />
      </div>
    );
  };

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} figure="user">
        <div className="mt-7 flex flex-wrap gap-3">
          <UserSearch query={query} />
          <CreateUser canCreateAdmins={canManage(myRole, "admin")} />
        </div>
      </PageHeader>
      <div className="page-gutter">
        {/* Always in the page: only a change in a region that is already there is read aloud. */}
        <p role="status" className="heading-section mb-3 min-h-[1.1em]">
          {data && !error ? <CountUp value={data.totalItems} format={(count) => t("count", { count })} /> : null}
        </p>
        {results()}
      </div>
    </>
  );
}

export function UsersView() {
  return <AdminOnly>{({ role }) => <Users myRole={role} />}</AdminOnly>;
}
