import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    createKnowledgeBase,
    importURLToKB,
    indexKnowledgeBase,
    listKBDocuments,
    listKnowledgeBases,
    updateKnowledgeBase,
    uploadKBDocuments,
} from "./api";

export function useKnowledgeBases() {
    return useQuery({
        queryKey: ["kb", "list"],
        queryFn: () => listKnowledgeBases(false),
        refetchOnWindowFocus: false,
    });
}

export function useCreateKnowledgeBase() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: createKnowledgeBase,
        onSuccess() {
            void qc.invalidateQueries({ queryKey: ["kb", "list"] });
        },
    });
}

export function useUpdateKnowledgeBase() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ kbId, input }: { kbId: string; input: any }) =>
            updateKnowledgeBase(kbId, input),
        onSuccess() {
            void qc.invalidateQueries({ queryKey: ["kb", "list"] });
        },
    });
}

export function useKBDocuments(kbId: string | null | undefined) {
    return useQuery({
        queryKey: ["kb", "documents", kbId],
        queryFn: () => {
            if (!kbId) {
                return [];
            }
            return listKBDocuments(kbId);
        },
        enabled: !!kbId,
        refetchOnWindowFocus: false,
    });
}

export function useUploadKBDocuments() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ kbId, files }: { kbId: string; files: File[] }) =>
            uploadKBDocuments(kbId, files),
        onSuccess(_, vars) {
            void qc.invalidateQueries({ queryKey: ["kb", "documents", vars.kbId] });
        },
    });
}

export function useImportURLToKB() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ kbId, url }: { kbId: string; url: string }) =>
            importURLToKB(kbId, url),
        onSuccess(_, vars) {
            void qc.invalidateQueries({ queryKey: ["kb", "documents", vars.kbId] });
        },
    });
}

export function useIndexKnowledgeBase() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ kbId }: { kbId: string }) => indexKnowledgeBase(kbId),
        onSuccess(_, vars) {
            void qc.invalidateQueries({ queryKey: ["kb", "documents", vars.kbId] });
        },
    });
}

