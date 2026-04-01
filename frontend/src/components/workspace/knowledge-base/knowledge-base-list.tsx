"use client";

import { BookOpenTextIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

import type { KnowledgeBase } from "@/core/kb/types";

export function KnowledgeBaseList({
    knowledgeBases,
    selectedKbId,
    isLoading,
    onSelect,
}: {
    knowledgeBases: KnowledgeBase[];
    selectedKbId: string | null;
    isLoading: boolean;
    onSelect: (kbId: string) => void;
}) {
    return (
        <Card className="min-h-0 overflow-hidden">
            <div className="border-b p-4">
                <div className="flex items-center justify-between">
                    <div className="text-sm font-medium">知识库列表</div>
                    <div className="text-muted-foreground flex items-center gap-1 text-xs">
                        <BookOpenTextIcon className="size-4" />
                        {knowledgeBases.length}
                    </div>
                </div>
                <div className="text-muted-foreground mt-1 text-xs">
                    选择一个知识库进行导入与检索
                </div>
            </div>
            <ScrollArea className="h-[calc(100%-73px)]">
                <div className="p-2">
                    {isLoading ? (
                        <div className="text-muted-foreground p-4 text-sm">加载中…</div>
                    ) : knowledgeBases.length === 0 ? (
                        <div className="text-muted-foreground p-4 text-sm">暂无知识库</div>
                    ) : (
                        knowledgeBases.map((k) => (
                            <button
                                key={k.id}
                                type="button"
                                onClick={() => onSelect(k.id)}
                                className={cn(
                                    "hover:bg-accent/40 w-full rounded-lg border p-3 text-left transition",
                                    k.id === selectedKbId
                                        ? "bg-accent/40 border-foreground/10"
                                        : "border-transparent",
                                )}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="truncate text-sm font-medium">{k.name}</div>
                                    <div className="text-muted-foreground text-[10px]">
                                        {new Date(k.created_at).toLocaleDateString()}
                                    </div>
                                </div>
                                {k.description ? (
                                    <div className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                                        {k.description}
                                    </div>
                                ) : null}
                            </button>
                        ))
                    )}
                </div>
            </ScrollArea>
        </Card>
    );
}

