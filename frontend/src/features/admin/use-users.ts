"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/query-keys";

/** Use only inside AdminOnly. The server checks the permission on every request anyway. */
export function useUsers(query: string, page: number) {
  return useQuery({
    queryKey: queryKeys.adminUsers(query, page),
    queryFn: () => unwrap(api.GET("/admin/users", { params: { query: { q: query || undefined, page } } })),
    placeholderData: keepPreviousData,
  });
}
