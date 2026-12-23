import type { ErrorCode, FieldError, Problem } from "./types";

/** Codici del contratto più quelli che nascono nel client, quando la risposta non arriva o non è leggibile. */
export type AppErrorCode = ErrorCode | "NETWORK";

export class ApiError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;
  readonly fieldErrors: FieldError[];
  readonly retryAfterSeconds: number | null;

  constructor(init: {
    code: AppErrorCode;
    status?: number;
    fieldErrors?: FieldError[];
    retryAfterSeconds?: number | null;
    cause?: unknown;
  }) {
    super(`API ${init.status ?? 0} ${init.code}`, { cause: init.cause });
    this.name = "ApiError";
    this.code = init.code;
    this.status = init.status ?? 0;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }
}

function isProblem(value: unknown): value is Problem {
  return typeof value === "object" && value !== null && "code" in value && typeof value.code === "string";
}

function toApiError(response: Response, body: unknown): ApiError {
  const retryAfter = Number(response.headers.get("Retry-After"));
  return new ApiError({
    code: isProblem(body) ? body.code : "INTERNAL",
    status: response.status,
    fieldErrors: isProblem(body) ? body.errors : undefined,
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  });
}

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/** Trasforma il risultato di openapi-fetch in un valore oppure in un {@link ApiError}. */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw new ApiError({ code: "NETWORK", cause });
  }
  if (!result.response.ok) throw toApiError(result.response, result.error);
  return result.data as T;
}
