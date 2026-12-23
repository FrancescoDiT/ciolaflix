"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/query-keys";

/** Da usare solo dentro AdminOnly. Il permesso lo verifica comunque il server a ogni richiesta. */
export function useUsers(query: string, page: number) {
  return useQuery({
    queryKey: queryKeys.adminUsers(query, page),
    queryFn: () => unwrap(api.GET("/admin/users", { params: { query: { q: query || undefined, page } } })),
    placeholderData: keepPreviousData,
  });
}
