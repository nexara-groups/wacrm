const REJECTION_LABELS: Record<string, string> = {
  ABUSIVE_CONTENT: "Meta rejected this template because the content violates WhatsApp policies.",
  CATEGORY_NOT_AVAILABLE: "Meta rejected this template because the category is not available in this region.",
  INCORRECT_CATEGORY: "Meta rejected this template because the content does not match the selected category.",
  INVALID_FORMAT: "Meta rejected this template because the format is invalid.",
  NONE: "Meta did not provide a specific rejection reason.",
  PROMOTIONAL: "Meta rejected this template because the content looks promotional for the selected category.",
  SCAM: "Meta rejected this template because the content looks like a scam or misleading offer.",
  TAG_CONTENT_MISMATCH: "Meta rejected this template because the content does not match the assigned category tag.",
};

export function composeRejectionReason(
  code?: string | null,
  detail?: string | null,
): string | null {
  const normalizedCode = code?.trim() || null;
  const normalizedDetail = detail?.trim() || null;
  if (!normalizedCode && !normalizedDetail) return null;
  if (normalizedCode && normalizedDetail && normalizedDetail !== normalizedCode) {
    return `${normalizedCode}: ${normalizedDetail}`;
  }
  return normalizedCode ?? normalizedDetail;
}

export function formatRejectionReason(reason: string | null | undefined): string {
  const value = reason?.trim();
  if (!value) return "Meta rejected this template. Sync from Meta to load the rejection reason.";
  const [code, ...rest] = value.split(":");
  const label = REJECTION_LABELS[code.trim()] ?? null;
  const detail = rest.join(":").trim();
  if (label && detail) return `${label} ${detail}`;
  if (label) return label;
  return value;
}
