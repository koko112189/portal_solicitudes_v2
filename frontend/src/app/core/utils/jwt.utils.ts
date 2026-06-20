function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) {
      return null;
    }

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(normalized)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getJwtExpirationMs(token: string): number | null {
  const decoded = decodeJwtPayload(token);
  const exp = decoded?.['exp'];
  return typeof exp === 'number' ? exp * 1000 : null;
}

export function getJwtClaim(token: string, claim: string): string | null {
  const decoded = decodeJwtPayload(token);
  const value = decoded?.[claim];
  return typeof value === 'string' ? value : null;
}
