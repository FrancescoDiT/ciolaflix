import type { ErrorCode, FieldError, Problem } from "./types";

/** Codes from the contract plus those that arise in the client, when the response does not arrive or cannot be read. */
type AppErrorCode = ErrorCode | "NETWORK";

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

/** Turns the openapi-fetch result into a value or an {@link ApiError}. */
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

/** null when the API fails, for what a page can do without. Other errors are defects of the code and reach error.tsx. */
export async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
