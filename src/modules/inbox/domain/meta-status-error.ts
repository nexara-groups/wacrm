export interface MetaStatusError {
  code?: number | string | null;
  title?: string | null;
  message?: string | null;
  error_data?: { details?: string | null } | null;
}

export function formatMetaStatusError(error: MetaStatusError | null | undefined): {
  code: string | null;
  message: string | null;
} {
  if (!error) return { code: null, message: null };
  const code = error.code == null || error.code === "" ? null : String(error.code);
  const parts = [error.title, error.message, error.error_data?.details]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  const unique = [...new Set(parts)];
  const body = unique.join(" — ");
  if (code && body) return { code, message: `${code}: ${body}` };
  if (code) return { code, message: code };
  return { code: null, message: body || null };
}

export function webhookHasInboundMessages(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const entries = (payload as { entry?: Array<{ changes?: Array<{ value?: { messages?: unknown[] } }> }> }).entry ?? [];
  return entries.some((entry) =>
    (entry.changes ?? []).some((change) => (change.value?.messages?.length ?? 0) > 0),
  );
}
