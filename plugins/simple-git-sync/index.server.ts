import type { PluginServerContext, PluginHandlerContext } from "@getpaseo/plugin/server";
import { cancel, start, status } from "./shared/sync";
import { discover, inspect } from "./server/repository";
import { Tasks } from "./server/tasks";

async function resolveRepo(ctx: PluginHandlerContext, id: string) {
  const workspace = await ctx.paseo.workspaces.ref(id).refresh();
  if (!workspace?.workspaceDirectory) throw Error("workspace-unavailable");
  return discover(workspace.workspaceDirectory);
}

export default function contribute(server: PluginServerContext) {
  const tasks = new Tasks();
  server.handle(status, async ({ workspaceId }, ctx) => {
    const repo = await resolveRepo(ctx, workspaceId).catch(() => null);
    if (!repo) return { repo: null, jobs: [], fetched: null };
    const snapshot = tasks.snapshot(repo.root);
    return { repo: snapshot.jobs[0]?.active ? tasks.pendingState(repo.root) : await inspect(repo), ...snapshot };
  });
  server.handle(start, async (request, ctx) => tasks.start(await resolveRepo(ctx, request.workspaceId),
    request.op, request.expected, request.options, request.confirmed));
  server.handle(cancel, async ({ workspaceId, id }, ctx) =>
    tasks.cancel((await resolveRepo(ctx, workspaceId)).root, id));
  return () => tasks.dispose();
}
