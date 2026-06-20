export function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const payload = error as { error?: { detail?: string; message?: string; title?: string } };
  return payload.error?.detail ?? payload.error?.message ?? payload.error?.title ?? fallback;
}
