let activeBearerToken: string | null = null;

export function setActiveBearerToken(token: string | null): void {
  activeBearerToken = token && token.trim() ? token.trim() : null;
}

export function getActiveBearerToken(): string | null {
  return activeBearerToken;
}
