"use client";

import { BookOpenTextIcon, PlusIcon, RefreshCcwIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KnowledgeBaseList } from "@/components/workspace/knowledge-base/knowledge-base-list";
import { KnowledgeBasePanel } from "@/components/workspace/knowledge-base/knowledge-base-panel";
import { CreateKBDialog } from "@/components/workspace/knowledge-base/create-kb-dialog";
import {
    useCreateKnowledgeBase,
    useImportURLToKB,
    useIndexKnowledgeBase,
    useKBDocuments,
    useKnowledgeBases,
    useUploadKBDocuments,
} from "@/core/kb/hooks";

export default function KnowledgeBasesPage() {
    const { data: kbs, isLoading, refetch } = useKnowledgeBases();
    const [selectedKbId, setSelectedKbId] = useState<string | null>(null);
    const kbId = selectedKbId ?? (kbs?.[0]?.id ?? null);
    const { data: docs, isLoading: docsLoading, refetch: refetchDocs } =
        useKBDocuments(kbId);
    const createKB = useCreateKnowledgeBase();
    const uploadDocs = useUploadKBDocuments();
    const importURL = useImportURLToKB();
    const indexKB = useIndexKnowledgeBase();

    const [createOpen, setCreateOpen] = useState(false);
    const selectedKb = useMemo(
        () => (kbs ?? []).find((k) => k.id === kbId) ?? null,
        [kbs, kbId],
    );

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center justify-between gap-4 px-6 pt-6">
                <div className="flex items-center gap-3">
                    <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl border">
                        <BookOpenTextIcon className="size-5" />
                    </div>
                    <div className="min-w-0">
                        <div className="text-lg font-semibold">知识库</div>
                        <div className="text-muted-foreground text-xs">
                            导入 / 索引 / 检索测试
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void refetch()}
                    >
                        <RefreshCcwIcon className="size-4" />
                        刷新
                    </Button>
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                        <PlusIcon className="size-4" />
                        新建知识库
                    </Button>
                </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 p-6">
                <div className="col-span-4 min-h-0">
                    <KnowledgeBaseList
                        knowledgeBases={kbs ?? []}
                        selectedKbId={kbId}
                        isLoading={isLoading}
                        onSelect={(id) => setSelectedKbId(id)}
                    />
                </div>

                <div className="col-span-8 min-h-0">
                    <KnowledgeBasePanel
                        kbId={kbId}
                        selectedKb={selectedKb}
                        documents={docs ?? []}
                        docsLoading={docsLoading}
                        uploadPending={uploadDocs.isPending}
                        importPending={importURL.isPending}
                        indexPending={indexKB.isPending}
                        onUpload={(files) => {
                            if (!kbId) return;
                            uploadDocs.mutate(
                                { kbId, files },
                                {
                                    onSuccess() {
                                        toast.success("上传成功");
                                        void refetchDocs();
                                    },
                                    onError(err) {
                                        toast.error(err instanceof Error ? err.message : "上传失败");
                                    },
                                },
                            );
                        }}
                        onImportURL={(url) => {
                            if (!kbId) return;
                            importURL.mutate(
                                { kbId, url },
                                {
                                    onSuccess() {
                                        toast.success("导入成功");
                                        void refetchDocs();
                                    },
                                    onError(err) {
                                        toast.error(err instanceof Error ? err.message : "导入失败");
                                    },
                                },
                            );
                        }}
                        onIndex={() => {
                            if (!kbId) return;
                            indexKB.mutate(
                                { kbId },
                                {
                                    onSuccess(res) {
                                        toast.success(
                                            `索引完成：${res.indexed_documents} 文档 / ${res.chunks} 片段`,
                                        );
                                        void refetchDocs();
                                    },
                                    onError(e) {
                                        toast.error(e instanceof Error ? e.message : "索引失败");
                                    },
                                },
                            );
                        }}
                    />
                </div>
            </div>

            <CreateKBDialog
                open={createOpen}
                onOpenChange={setCreateOpen}
                isCreating={createKB.isPending}
                onCreate={(input) => {
                    createKB.mutate(input, {
                        onSuccess(kb) {
                            toast.success("创建成功");
                            setSelectedKbId(kb.id);
                            setCreateOpen(false);
                        },
                        onError(e) {
                            toast.error(e instanceof Error ? e.message : "创建失败");
                        },
                    });
                }}
            />
        </div>
    );
}

