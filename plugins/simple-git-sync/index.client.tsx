import { useEffect } from "react";
import { Text } from "react-native";
import type { PluginClientContext, PluginButtonRegistration, PluginButtonIconProps, PluginButtonContentProps } from "@getpaseo/plugin/client";
import { Badge, Menu, useStatus } from "./client/menu";
import { Settings, usePreferences } from "./client/settings";
import { label } from "./shared/sync";

export default function contribute(client: PluginClientContext) {
  const buttons = new Map<string, PluginButtonRegistration>();
  const removeSettings = client.addSettingsScreen({ id: "sync", title: "Simple Git Sync", icon: "RefreshCw", Component: Settings });
  const removeBadge = client.addWorkspaceRowBadgeItem({ id: "sync-task", title: "Simple Git Sync", icon: "RefreshCw", Component: Badge });
  function Icon(props: PluginButtonIconProps) {
    const { data, isError } = useStatus(props);
    const { options } = usePreferences();
    const job = data?.jobs[0];
    const text = isError ? "!" : options && data ? label(data.repo, job, options) : "…";
    useEffect(() => { buttons.get(props.workspaceId)?.update({ label: text }); }, [props.workspaceId, text]);
    return <Text style={{ color: props.color, fontSize: props.size }}>⇅</Text>;
  }
  function Content(props: PluginButtonContentProps) {
    return <Menu {...props} settingsPage={() => client.openSettings("sync")} />;
  }
  let disposed = false;
  let sequence = 0;
  let timer: ReturnType<typeof setTimeout>;
  async function refresh() {
    try {
      const ids = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.paseo.workspaces.list({ page: { limit: 100, cursor } });
        if (disposed) return;
        for (const entry of page.entries) ids.add(entry.id);
        cursor = page.pageInfo.nextCursor ?? undefined;
      } while (cursor);
      if (disposed) return;
      for (const [id, button] of buttons) {
        if (!ids.has(id)) { button.remove(); buttons.delete(id); }
      }
      for (const id of ids) {
        if (buttons.has(id)) continue;
        buttons.set(id, client.addHeaderButton({ id: "sync-" + (++sequence), workspaceId: id,
          button: { title: "Simple Git Sync", label: "…", icon: Icon, behavior: { kind: "popover", Content } } }));
      }
    } catch {
      if (!disposed) console.warn("Simple Git Sync: workspace discovery failed, retrying.");
    } finally {
      if (!disposed) timer = setTimeout(() => void refresh(), 15000);
    }
  }
  void refresh();
  return () => {
    disposed = true;
    clearTimeout(timer);
    for (const button of buttons.values()) button.remove();
    removeBadge(); removeSettings();
  };
}
