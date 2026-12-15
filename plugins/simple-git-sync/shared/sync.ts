import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const preferences = defineSettings({
  id: "sync", version: 1, scope: "device",
  schema: z.object({
    branch: z.boolean().default(true),
    ahead: z.boolean().default(true),
    behind: z.boolean().default(true),
    changes: z.boolean().default(true),
    confirm: z.boolean().default(false),
    policy: z.enum(["ff", "fetch"]).default("ff"),
    language: z.enum(["auto", "zh", "en"]).default("auto"),
    connect: z.number().int().min(0).max(3600).default(30),
    idle: z.number().int().min(0).max(86400).default(300),
    total: z.number().int().min(0).max(10080).default(0),
  }),
});
export type Options = z.infer<typeof preferences.schema>;
const operation = z.enum(["Sync", "Fetch", "Pull", "Push"]);
export type Operation = z.infer<typeof operation>;
const state = z.object({
  branch: z.string(), head: z.string(), upstream: z.string(),
  ahead: z.number(), behind: z.number(), changes: z.number(), blocked: z.boolean(),
});
export type State = z.infer<typeof state>;
const job = z.object({
  id: z.string(), op: operation, phase: z.string(), active: z.boolean(),
  log: z.array(z.string()), started: z.number(), percent: z.number().nullable(),
});
export type Job = z.infer<typeof job>;
const workspace = z.object({ workspaceId: z.string().min(1) });
export const status = defineRpc({
  name: "sync.status", input: workspace,
  output: z.object({ repo: state.nullable(), jobs: z.array(job), fetched: z.number().nullable() }),
});
export const start = defineRpc({
  name: "sync.start",
  input: workspace.extend({ op: operation, expected: state, options: preferences.schema, confirmed: z.boolean() }),
  output: z.string(),
});
export const cancel = defineRpc({
  name: "sync.cancel", input: workspace.extend({ id: z.string() }), output: z.boolean(),
});

export function label(repo: State | null, task: Job | undefined, options: Options) {
  const progress = task?.active ? task.op + (task.percent === null ? "…" : " " + task.percent + "%") : "";
  if (!repo) return progress || "—";
  const counts = repo.upstream;
  return [
    options.branch && (repo.branch || "HEAD"),
    options.ahead && counts && "↑" + repo.ahead,
    options.behind && counts && "↓" + repo.behind,
    options.changes && "●" + repo.changes,
    progress || (task?.phase === "failed" || repo.blocked || (repo.ahead && repo.behind) ? "!" : ""),
  ].filter(Boolean).join(" ") || "Sync";
}
