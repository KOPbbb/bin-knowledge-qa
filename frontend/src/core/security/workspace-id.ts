const WORKSPACE_ID_KEY = "bin.workspace-id";

export function getWorkspaceId(): string {
  if (typeof window === "undefined") return "default";
  const ws = (localStorage.getItem(WORKSPACE_ID_KEY) ?? "").trim();
  return ws ? ws : "default";
}

export function setWorkspaceId(workspaceId: string) {
  if (typeof window === "undefined") return;
  const value = workspaceId.trim();
  if (!value) {
    localStorage.removeItem(WORKSPACE_ID_KEY);
    return;
  }
  localStorage.setItem(WORKSPACE_ID_KEY, value);
}
