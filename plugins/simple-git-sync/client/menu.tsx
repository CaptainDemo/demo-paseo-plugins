import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRpc, type PluginButtonContentProps, type PluginWorkspaceRowBadgeItemProps } from "@getpaseo/plugin/client";
import { WorkspaceRowBadge } from "@getpaseo/plugin/client/ui";
import { Pressable, ScrollView, Text, View } from "react-native";
import { cancel, start, status, type Operation } from "../shared/sync";
import { usePreferences } from "./settings";

export function useStatus(props: Pick<PluginButtonContentProps, "host" | "workspaceId">, enabled = true) {
  const read = useRpc(status);
  return useQuery({
    queryKey: ["simple-git-sync", props.host.id, props.workspaceId],
    queryFn: () => read({ workspaceId: props.workspaceId }),
    enabled: query => enabled || !!query.state.data?.jobs[0]?.active, retry: false, staleTime: 750,
    refetchInterval: query => query.state.data?.jobs[0]?.active ? 1500 : 20000,
  });
}

export function Badge(props: PluginWorkspaceRowBadgeItemProps) {
  const job = useStatus(props, false).data?.jobs[0];
  if (!job?.active && job?.phase !== "failed") return null;
  return <WorkspaceRowBadge label={job.active ? job.op + "…" : "! " + job.op} />;
}

export function Menu(props: PluginButtonContentProps & { settingsPage(): void }) {
  const { workspaceId, theme } = props;
  const { options, t } = usePreferences();
  const query = useStatus(props);
  const { repo, jobs = [], fetched } = query.data ?? {};
  const task = jobs[0];
  const submit = useRpc(start), stop = useRpc(cancel);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(false);
  const [detail, setDetail] = useState("");
  const color = theme.colors.foreground;
  const identity = JSON.stringify([workspaceId, repo, options]);
  async function act(op: Operation | "cancel") {
    if (busy || !options) return;
    if (op === "Sync" && options.confirm && confirm !== identity) { setConfirm(identity); return; }
    setBusy(true); setError(""); setConfirm("");
    try {
      if (op === "cancel") await stop({ workspaceId, id: task.id });
      else if (repo) await submit({ workspaceId, expected: repo, op, options, confirmed: confirm === identity });
    } catch { setError(t("请求失败，请刷新状态", "Request failed. Refresh status.")); }
    finally { await query.refetch(); setBusy(false); }
  }
  function row(title: string, action: () => void, note = "", disabled = false) {
    return <Pressable key={title} accessibilityRole="button" disabled={disabled} onPress={action}
      style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.6 : 1, paddingVertical: 8, flexDirection: "row", gap: 10 })}>
      <Text style={{ color, fontWeight: "500" }}>{title}</Text>
      <Text style={{ color, opacity: 0.7, flexShrink: 1 }}>{note}</Text>
    </Pressable>;
  }
  const reason = !repo ? t("未找到仓库", "No repository") : !repo.branch ? "Detached HEAD"
    : !repo.upstream ? t("未设置上游", "No upstream")
    : repo.blocked ? t("仓库操作中或有冲突", "Repository busy or conflicted")
    : repo.ahead && repo.behind ? t("分支分歧，请手动处理", "Diverged. Resolve manually.") : "";
  const locked = busy || query.isError || !options || !repo?.branch || !repo.upstream || repo.blocked;
  const phases: Record<string,string> = { done:t("完成","Done"), failed:t("失败","Failed"), queued:t("排队","Queued"),
    checking:t("检查中","Checking"), cancelled:t("已取消","Cancelled"), cancelling:t("取消中","Cancelling") };
  return <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ padding: 12, minWidth: 245 }}>
    {repo && <View style={{ gap: 5, marginBottom: 6 }}>
      <Text style={{ color, fontWeight: "600" }}>{repo.branch || "HEAD"} → {repo.upstream || "—"}</Text>
      <Text style={{ color }}>{repo.upstream ? "↑ " + repo.ahead + "   ↓ " + repo.behind : "—"}   ● {repo.changes} {t("个本地修改", "local changes")}</Text>
    </View>}
    {query.isError || error ? <Text style={{ color }}>{error || t("状态已过期，正在重试", "Stale status. Retrying.")}</Text> : null}
    {!task?.active && (query.isPending ? <Text style={{ color }}>…</Text> : <>
      {!!reason && <Text style={{ color }}>{reason}</Text>}
      {row("⇅  Sync", () => act("Sync"), options?.policy === "fetch" ? "Fetch" : t("快进或推送", "Fast-forward or push"), locked || confirm === identity || (!!reason && options?.policy !== "fetch"))}
      {confirm === identity && <View style={{ flexDirection: "row", gap: 18 }}>
        {row(t("确认同步","Confirm Sync"), () => act("Sync"), "", locked)}
        {row(t("返回","Back"), () => setConfirm(""))}
      </View>}
      {row("↻  Fetch", () => act("Fetch"), "", !!locked)}
      {row("↓  Pull", () => act("Pull"), t("仅快进","Fast-forward only"), locked || !!reason)}
      {row("↑  Push", () => act("Push"), "", locked || !!reason || !repo?.ahead || !!repo.behind)}
    </>)}
    {jobs.slice(0, history ? 20 : 1).map(j => <View key={j.id}>
      {row(j.op + " · " + (phases[j.phase] ?? j.phase), () => setDetail(detail === j.id ? "" : j.id),
        (j.active && j.percent !== null ? j.percent + "%  " : "") + new Date(j.started).toLocaleTimeString() + " ›")}
      {(detail === j.id || (j === task && j.phase === "failed")) &&
        <Text selectable style={{ color, fontSize: 12 }}>{j.log.join("\n") || "—"}</Text>}
      {j.active && row(t("取消任务","Cancel task"), () => act("cancel"), "", busy || j.phase === "cancelling")}
    </View>)}
    {jobs.length > 1 && row(t("任务记录","History"), () => setHistory(!history), history ? "−" : "+")}
    {row(t("刷新","Refresh"), () => { setError(""); void query.refetch(); }, "Fetch · " + (fetched ? new Date(fetched).toLocaleString() : "—"))}
    {row(t("设置","Settings"), () => { props.close(); props.settingsPage(); })}
  </ScrollView>;
}
