"use client";

import { Settings2Icon } from "lucide-react";
import { useEffect, useState } from "react";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAdminToken, setAdminToken } from "@/core/security/admin-token";
import { getWorkspaceId, setWorkspaceId } from "@/core/security/workspace-id";

export default function WorkspaceSettingsPage() {
    const [adminToken, setAdminTokenState] = useState("");
    const [workspaceId, setWorkspaceIdState] = useState("default");

    useEffect(() => {
        setAdminTokenState(getAdminToken() ?? "");
        setWorkspaceIdState(getWorkspaceId());
    }, []);

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center gap-3 px-6 pt-6">
                <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl border">
                    <Settings2Icon className="size-5" />
                </div>
                <div>
                    <div className="text-lg font-semibold">控制台</div>
                    <div className="text-muted-foreground text-xs">
                        权限 / 模型 / Skills / 渠道（骨架）
                    </div>
                </div>
            </div>

            <div className="min-h-0 flex-1 p-6">
                <Card className="h-full p-4">
                    <Tabs defaultValue="members" className="h-full">
                        <TabsList>
                            <TabsTrigger value="members">成员与权限</TabsTrigger>
                            <TabsTrigger value="models">模型中心</TabsTrigger>
                            <TabsTrigger value="skills">Skills</TabsTrigger>
                            <TabsTrigger value="channels">渠道集成</TabsTrigger>
                        </TabsList>
                        <TabsContent value="members" className="mt-4">
                            <div className="space-y-6">
                                <div>
                                    <div className="text-sm font-medium">访问控制（MVP）</div>
                                    <div className="text-muted-foreground mt-1 text-sm">
                                        后端若配置了环境变量 `DEERFLOW_ADMIN_TOKEN`，则知识库的写操作（新建/上传/索引等）需要携带同样的 token。
                                    </div>
                                    <div className="mt-3 grid gap-2">
                                        <Input
                                            value={adminToken}
                                            placeholder="输入 Admin Token（可留空）"
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                setAdminTokenState(v);
                                                setAdminToken(v);
                                            }}
                                        />
                                        <div className="text-muted-foreground text-xs">
                                            保存到浏览器本地存储：仅用于本机调试/内网部署。
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <div className="text-sm font-medium">工作区 ID（MVP）</div>
                                    <div className="text-muted-foreground mt-1 text-sm">
                                        用于把知识库数据隔离到不同工作区（通过后端识别的 workspace header）。默认值为 `default`。
                                    </div>
                                    <div className="mt-3 grid gap-2">
                                        <Input
                                            value={workspaceId}
                                            placeholder="default"
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                setWorkspaceIdState(v);
                                                setWorkspaceId(v);
                                            }}
                                        />
                                        <div className="text-muted-foreground text-xs">
                                            这不会影响既有对话 thread 的沙箱目录；只影响知识库的存储与检索范围。
                                        </div>
                                    </div>
                                </div>

                                <div className="text-muted-foreground text-sm">
                                    即将支持：邀请成员、角色管理、知识库可见范围、审计日志。
                                </div>
                            </div>
                        </TabsContent>
                        <TabsContent value="models" className="mt-4">
                            <div className="text-muted-foreground text-sm">
                                即将支持：可用模型列表、默认策略、能力标签。
                            </div>
                        </TabsContent>
                        <TabsContent value="skills" className="mt-4">
                            <div className="text-muted-foreground text-sm">
                                即将支持：技能启用/禁用、上传 .skill 安装入口。
                            </div>
                        </TabsContent>
                        <TabsContent value="channels" className="mt-4">
                            <div className="text-muted-foreground text-sm">
                                即将支持：Slack/飞书/Telegram 接入与开关。
                            </div>
                        </TabsContent>
                    </Tabs>
                </Card>
            </div>
        </div>
    );
}

