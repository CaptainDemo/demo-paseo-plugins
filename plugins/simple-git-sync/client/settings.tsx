import { defineTranslations, useSettings, useTranslation, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import { Pressable, ScrollView, Text, View } from "react-native";
import { preferences, type Options } from "../shared/sync";

const messages = defineTranslations({ resources: { en: { title: "Simple Git Sync" }, zh: { title: "Simple Git Sync" } } });

export function usePreferences() {
  const settings = useSettings(preferences);
  const { locale } = useTranslation(messages);
  const options = settings.status === "ready" ? settings.values : undefined;
  const zh = (options?.language === "auto" || !options ? locale : options.language).startsWith("zh");
  return { settings, options, t: (cn: string, en: string) => zh ? cn : en };
}

export function Settings({ theme }: PluginSurfaceProps) {
  const { settings, options, t } = usePreferences();
  const color = theme.colors.foreground;
  const reset = <Pressable disabled={settings.saving} onPress={() => void settings.reset()}>
    <Text style={{ color, paddingVertical: 16 }}>{t("恢复默认设置", "Reset to defaults")}</Text>
  </Pressable>;
  if (!options || settings.status !== "ready") return <View>
    <Text style={{ color }}>{"error" in settings ? settings.error : "…"}</Text>{settings.status === "invalid" && reset}
  </View>;
  function choose<K extends keyof Options>(key: K, title: string, choices: [Options[K], string][]) {
    if (settings.status !== "ready") return null;
    const { values, revision } = settings;
    return <View key={key} style={{ marginBottom: 16, gap: 6 }}>
      <Text style={{ color, fontWeight: "600" }}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {choices.map(([value, label]) => {
          const selected = values[key] === value;
          return <Pressable key={String(value)} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            disabled={settings.saving || selected} onPress={() => void settings.save({ ...values, [key]: value }, revision)}
            style={{ backgroundColor: selected ? theme.colors.accent : theme.colors.surface0, padding: 8, borderRadius: 6 }}>
            <Text style={{ color: selected ? theme.colors.accentForeground : color }}>{label}</Text>
          </Pressable>;
        })}
      </View>
    </View>;
  }
  const toggle: [boolean, string][] = [[true, t("显示", "Show")], [false, t("隐藏", "Hide")]];
  return <ScrollView contentContainerStyle={{ padding: 16 }}>
    {choose("language", t("界面语言", "Language"), [["auto", t("跟随 Paseo", "Follow Paseo")], ["zh", "简体中文"], ["en", "English"]])}
    {choose("branch", t("分支名", "Branch"), toggle)}
    {choose("ahead", t("领先提交 ↑", "Ahead ↑"), toggle)}
    {choose("behind", t("落后提交 ↓", "Behind ↓"), toggle)}
    {choose("changes", t("本地修改 ●", "Local changes ●"), toggle)}
    {choose("confirm", "Sync", [[false, t("直接执行", "Run immediately")], [true, t("执行前确认", "Ask first")]])}
    {choose("policy", t("Sync 更新策略", "Sync policy"), [
      ["ff", t("仅安全快进或普通推送", "Fast-forward or normal push")],
      ["fetch", t("仅获取，手动更新", "Fetch only, update manually")]])}
    {choose("connect", t("HTTP 低速超时（秒）", "HTTP low-speed timeout (s)"), [[0,"Git"],[30,"30"],[60,"60"],[120,"120"]])}
    {choose("idle", t("传输进度停滞（秒）", "Progress idle timeout (s)"), [[0,t("关闭","Off")],[300,"300"],[600,"600"],[1800,"1800"]])}
    {choose("total", t("总时长（分钟）", "Total time (min)"), [[0,t("不限","Unlimited")],[60,"60"],[240,"240"],[720,"720"]])}
    {settings.saveError && <Text style={{ color }}>{settings.saveError}</Text>}
    {reset}
  </ScrollView>;
}
