"use client";

import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function CreateKBDialog({
    open,
    onOpenChange,
    onCreate,
    isCreating,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCreate: (input: { name: string; description?: string }) => void;
    isCreating: boolean;
}) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                onOpenChange(next);
                if (!next) {
                    setName("");
                    setDescription("");
                }
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>新建知识库</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                    <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="知识库名称"
                    />
                    <Textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="描述（可选）"
                        rows={4}
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        取消
                    </Button>
                    <Button
                        disabled={isCreating || !name.trim()}
                        onClick={() => {
                            const n = name.trim();
                            if (!n) {
                                toast.error("请输入知识库名称");
                                return;
                            }
                            onCreate({ name: n, description: description.trim() || undefined });
                        }}
                    >
                        {isCreating ? <Loader2Icon className="size-4 animate-spin" /> : null}
                        创建
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

