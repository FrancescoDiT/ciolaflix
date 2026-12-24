"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { CreateUserRequest, SetPasswordRequest, UpdateUserRequest } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";

/** Use only inside AdminOnly. The server checks the permission on every request anyway. */
export function useUsers(query: string, page: number) {
  return useQuery({
    queryKey: queryKeys.adminUsers(query, page),
    queryFn: () => unwrap(api.GET("/admin/users", { params: { query: { q: query || undefined, page } } })),
    placeholderData: keepPreviousData,
  });
}

/** It is over once the list on screen is up to date. */
function useUserChange<Body>(send: (body: Body) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.adminUserLists }),
    // Some of them carry a password, which does not stay in memory.
    gcTime: 0,
  });
}

const paramsOf = (userId: string) => ({ ...csrf, path: { userId } });

export const useCreateUser = () =>
  useUserChange((body: CreateUserRequest) => unwrap(api.POST("/admin/users", { body, params: csrf })));

export const useRenameUser = (userId: string) =>
  useUserChange((body: UpdateUserRequest) => unwrap(api.PATCH("/admin/users/{userId}", { body, params: paramsOf(userId) })));

export const useSetUserPassword = (userId: string) =>
  useUserChange((body: SetPasswordRequest) => unwrap(api.PUT("/admin/users/{userId}/password", { body, params: paramsOf(userId) })));

export const useDeleteUser = (userId: string) =>
  useUserChange<void>(() => unwrap(api.DELETE("/admin/users/{userId}", { params: paramsOf(userId) })));
