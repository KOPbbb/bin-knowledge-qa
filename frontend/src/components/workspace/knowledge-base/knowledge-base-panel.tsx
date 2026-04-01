"use client";

import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { KBSearchHit, KnowledgeBase, KBDocument } from "@/core/kb/types";
import { searchKnowledgeBase } from "@/core/kb/api";

export function KnowledgeBasePanel({
    kbId,
    selectedKb,
    documents,
    docsLoading,
    onUpload,
    uploadPending,
    onImportURL,
    importPending,
    onIndex,
    indexPending,
}: {
    kbId: string | null;
    selectedKb: KnowledgeBase | null;
    documents: KBDocument[];
    docsLoading: boolean;
    onUpload: (files: File[]) => void;
    uploadPending: boolean;
    onImportURL: (url: string) => void;
    importPending: boolean;
    onIndex: () => void;
    indexPending: boolean;
}) {
    const [urlInput, setUrlInput] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchHits, setSearchHits] = useState<KBSearchHit[]>([]);

    return (
        <Card className="min-h-0 overflow-hidden">
            <div className="border-b p-4">
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                            {selectedKb?.name ?? "未选择"}
                        </div>
                        <div className="text-muted-foreground mt-1 text-xs">
                            {selectedKb?.description ?? ""}
                        </div>
                    </div>
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={!kbId || indexPending}
                        onClick={() => {
                            if (!kbId) return;
                            onIndex();
                        }}
                    >
                        {indexPending ? <Loader2Icon className="size-4 animate-spin" /> : null}
                        一键索引
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="import" className="h-[calc(100%-73px)]">
                <div className="px-4 pt-3">
                    <TabsList>
                        <TabsTrigger value="import">导入</TabsTrigger>
                        <TabsTrigger value="documents">文档</TabsTrigger>
                        <TabsTrigger value="search">检索测试</TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="import" className="h-[calc(100%-52px)]">
                    <div className="grid h-full grid-cols-12 gap-4 p-4">
                        <Card className="col-span-6 p-4">
                            <div className="text-sm font-medium">文件导入</div>
                            <div className="text-muted-foreground mt-1 text-xs">
                                支持 pdf/docx/pptx/xlsx/txt/md
                            </div>
                            <Separator className="my-3" />
                            <input
                                type="file"
                                multiple
                                className="text-sm"
                                disabled={!kbId || uploadPending}
                                onChange={(e) => {
                                    if (!kbId) return;
                                    const files = Array.from(e.target.files ?? []);
                                    if (files.length === 0) return;
                                    onUpload(files);
                                    e.target.value = "";
                                }}
                            />
                        </Card>
                        <Card className="col-span-6 p-4">
                            <div className="text-sm font-medium">URL 导入</div>
                            <div className="text-muted-foreground mt-1 text-xs">
                                抓取网页内容并转为 Markdown
                            </div>
                            <Separator className="my-3" />
                            <div className="flex gap-2">
                                <Input
                                    value={urlInput}
                                    onChange={(e) => setUrlInput(e.target.value)}
                                    placeholder="https://..."
                                    disabled={!kbId || importPending}
                                />
                                <Button
                                    disabled={!kbId || importPending || !urlInput.trim()}
                                    onClick={() => {
                                        if (!kbId) return;
                                        onImportURL(urlInput.trim());
                                    }}
                                >
                                    {importPending ? (
                                        <Loader2Icon className="size-4 animate-spin" />
                                    ) : null}
                                    导入
                                </Button>
                            </div>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="documents" className="h-[calc(100%-52px)]">
                    <ScrollArea className="h-full">
                        <div className="p-4">
                            {docsLoading ? (
                                <div className="text-muted-foreground text-sm">加载中…</div>
                            ) : documents.length === 0 ? (
                                <div className="text-muted-foreground text-sm">暂无文档</div>
                            ) : (
                                <div className="space-y-2">
                                    {documents.map((d) => (
                                        <Card key={d.id} className="p-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-medium">
                                                        {d.title ?? d.source_uri}
                                                    </div>
                                                    <div className="text-muted-foreground mt-1 truncate text-xs">
                                                        {d.source_type === "url"
                                                            ? d.source_uri
                                                            : `文件：${d.source_uri}`}
                                                    </div>
                                                </div>
                                                <div className="text-muted-foreground text-xs">
                                                    {d.status}
                                                </div>
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </TabsContent>

                <TabsContent value="search" className="h-[calc(100%-52px)]">
                    <div className="h-full p-4">
                        <div className="flex items-center gap-2">
                            <Input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="输入问题，查看命中片段"
                                disabled={!kbId}
                            />
                            <Button
                                disabled={!kbId || !searchInput.trim()}
                                onClick={async () => {
                                    if (!kbId) return;
                                    try {
                                        const res = await searchKnowledgeBase({
                                            kb_ids: [kbId],
                                            query: searchInput.trim(),
                                            limit: 8,
                                        });
                                        setSearchHits(res.hits);
                                    } catch (e) {
                                        toast.error(e instanceof Error ? e.message : "检索失败");
                                    }
                                }}
                            >
                                检索
                            </Button>
                        </div>
                        <Separator className="my-4" />
                        <ScrollArea className="h-[calc(100%-64px)]">
                            {searchHits.length === 0 ? (
                                <div className="text-muted-foreground text-sm">暂无结果</div>
                            ) : (
                                <div className="space-y-2">
                                    {searchHits.map((h) => (
                                        <Card key={h.chunk_id} className="p-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="truncate text-sm font-medium">
                                                    {h.doc_title || "Document"}
                                                </div>
                                                <div className="text-muted-foreground text-xs">
                                                    {h.score.toFixed(3)}
                                                </div>
                                            </div>
                                            <div className="text-muted-foreground mt-2 whitespace-pre-wrap text-xs">
                                                {h.snippet}
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            )}
                        </ScrollArea>
                    </div>
                </TabsContent>
            </Tabs>
        </Card>
    );
}

