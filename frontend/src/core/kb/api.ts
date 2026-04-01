import { getBackendBaseURL } from "@/core/config";
import { getAdminToken } from "@/core/security/admin-token";
import { getWorkspaceId } from "@/core/security/workspace-id";

import type {
    KBSearchResponse,
    KBDocument,
    KnowledgeBase,
} from "./types";

export async function listKnowledgeBases(includeArchived = false) {
    const url = new URL(`${getBackendBaseURL()}/api/kb`);
    if (includeArchived) {
        url.searchParams.set("include_archived", "true");
    }
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = { "x-deerflow-workspace-id": ws };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(url.toString(), { headers });
    if (!res.ok) {
        throw new Error("Failed to load knowledge bases");
    }
    const json = (await res.json()) as { knowledge_bases: KnowledgeBase[] };
    return json.knowledge_bases;
}

export async function createKnowledgeBase(input: {
    name: string;
    description?: string;
}) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-deerflow-workspace-id": ws,
    };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb`, {
        method: "POST",
        headers,
        body: JSON.stringify(input),
    });
    if (!res.ok) {
        throw new Error("Failed to create knowledge base");
    }
    const json = (await res.json()) as { knowledge_base: KnowledgeBase };
    return json.knowledge_base;
}

export async function updateKnowledgeBase(
    kbId: string,
    input: { name?: string; description?: string; archived?: boolean },
) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-deerflow-workspace-id": ws,
    };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/${kbId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(input),
    });
    if (!res.ok) {
        throw new Error("Failed to update knowledge base");
    }
    const json = (await res.json()) as { knowledge_base: KnowledgeBase };
    return json.knowledge_base;
}

export async function listKBDocuments(kbId: string) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = { "x-deerflow-workspace-id": ws };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/${kbId}/documents`, { headers });
    if (!res.ok) {
        throw new Error("Failed to load documents");
    }
    const json = (await res.json()) as { documents: KBDocument[] };
    return json.documents;
}

export async function uploadKBDocuments(kbId: string, files: File[]) {
    const form = new FormData();
    for (const f of files) {
        form.append("files", f);
    }
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = { "x-deerflow-workspace-id": ws };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/${kbId}/documents/upload`, {
        method: "POST",
        headers,
        body: form,
    });
    if (!res.ok) {
        throw new Error("Failed to upload documents");
    }
    const json = (await res.json()) as { documents: KBDocument[] };
    return json.documents;
}

export async function importURLToKB(kbId: string, url: string) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-deerflow-workspace-id": ws,
    };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/${kbId}/documents/url`, {
        method: "POST",
        headers,
        body: JSON.stringify({ url }),
    });
    if (!res.ok) {
        throw new Error("Failed to import URL");
    }
    const json = (await res.json()) as { document: KBDocument };
    return json.document;
}

export async function indexKnowledgeBase(
    kbId: string,
    input?: { max_chunk_chars?: number; overlap_chars?: number },
) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-deerflow-workspace-id": ws,
    };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/${kbId}/index`, {
        method: "POST",
        headers,
        body: JSON.stringify(input ?? {}),
    });
    if (!res.ok) {
        throw new Error("Failed to index knowledge base");
    }
    return (await res.json()) as { indexed_documents: number; chunks: number };
}

export async function searchKnowledgeBase(input: {
    kb_ids: string[];
    query: string;
    limit?: number;
}) {
    const adminToken = getAdminToken();
    const ws = getWorkspaceId();
    const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-deerflow-workspace-id": ws,
    };
    if (adminToken) headers["x-deerflow-admin-token"] = adminToken;
    const res = await fetch(`${getBackendBaseURL()}/api/kb/search`, {
        method: "POST",
        headers,
        body: JSON.stringify(input),
    });
    if (!res.ok) {
        throw new Error("Search failed");
    }
    return (await res.json()) as KBSearchResponse;
}

