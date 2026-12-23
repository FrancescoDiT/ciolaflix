"use client";

import { useEffect } from "react";
import { PageErrorState } from "@/components/feedback/error-state";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <PageErrorState onRetry={retry} />;
}
