const ADMIN_TOKEN_KEY = "bin.admin-token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = (localStorage.getItem(ADMIN_TOKEN_KEY) ?? "").trim();
  return token ? token : null;
}

export function setAdminToken(token: string) {
  if (typeof window === "undefined") return;
  const value = token.trim();
  if (!value) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    return;
  }
  localStorage.setItem(ADMIN_TOKEN_KEY, value);
}
