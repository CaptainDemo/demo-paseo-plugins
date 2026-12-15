import { realpath } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { run, type Control } from "./process.ts";
import type { State } from "../shared/sync";

export async function discover(cwd: string) {
  const paths = await run(cwd, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir", "--git-dir"]);
  const [root, common, gitDir] = paths.split("\n");
  if (!root || !common || !gitDir) throw Error("no-repository");
  const key = await realpath(common);
  return { root, gitDir, key: process.platform === "win32" ? key.toLowerCase() : key };
}
export type Repo = Awaited<ReturnType<typeof discover>>;

export async function inspect({ root, gitDir }: Repo): Promise<State> {
  const rows = (await run(root, ["status", "--porcelain=v2", "-z", "--branch", "--untracked-files=all"])).split("\0");
  const value = (key: string) => rows.find(s => s.startsWith("# branch." + key + " "))?.split(" ")[2] ?? "";
  const ab = rows.find(s => s.startsWith("# branch.ab "))?.split(" ");
  const branch = value("head");
  let changes = 0, conflict = false;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].startsWith("u ")) conflict = true;
    if (/^[12u?] /.test(rows[i])) changes++;
    if (rows[i].startsWith("2 ")) i++;
  }
  return {
    branch: branch === "(detached)" ? "" : branch, head: value("oid"),
    upstream: value("upstream"), ahead: Number(ab?.[2] ?? 0), behind: -Number(ab?.[3] ?? 0),
    changes, blocked: conflict || ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-apply",
      "rebase-merge", "sequencer", "BISECT_START", "index.lock"].some(f => existsSync(join(gitDir, f))),
  };
}

export async function execute(repo: Repo, expected: State, ctrl: Control, fetched: () => void) {
  const { root } = repo;
  const { job, signal, options } = ctrl;
  async function check() {
    const s = await inspect(repo);
    if (signal.aborted) throw Error("cancelled");
    if (!s.branch || !s.upstream || s.head === "(initial)") throw Error("no-upstream");
    if (s.head !== expected.head || s.branch !== expected.branch || s.upstream !== expected.upstream)
      throw Error("state-changed");
    if (s.blocked) throw Error("busy");
    return s;
  }
  const initial = await check();
  const tracking = await run(root, ["for-each-ref", "--format=%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream)", "refs/heads/" + initial.branch]);
  const [remote, target, ref] = tracking.split("\0");
  if (!remote || remote === "." || remote.startsWith("-") || !target?.startsWith("refs/heads/") ||
      ref !== "refs/remotes/" + remote + "/" + target.slice(11)) throw Error("unsupported-upstream");
  const net = options.connect ? ["-c", "http.lowSpeedLimit=1", "-c", "http.lowSpeedTime=" + options.connect] : [];
  async function step(phase: string, args: string[], network = true) {
    if (signal.aborted) throw Error("cancelled");
    job.phase = phase;
    job.percent = null;
    await run(root, [...(network ? net : []), ...args], ctrl, network);
  }
  if (job.op !== "Push") {
    await step("Fetch", ["fetch", "--progress", "--no-prune", "--no-tags", "--no-recurse-submodules",
      "--refmap=", "--", remote, target + ":" + ref]);
    fetched();
    if (job.op === "Fetch" || (job.op === "Sync" && options.policy === "fetch")) return;
  }
  const tip = await run(root, ["rev-parse", "--verify", ref + "^{commit}"]);
  const s = await check();
  if (s.ahead && s.behind) throw Error("diverged");
  if (s.behind && job.op !== "Push") {
    await step("Pull", ["-c", "merge.autoStash=false", "merge", "--ff-only", "--no-autostash", "--no-overwrite-ignore", "--no-squash", tip], false);
  } else if (s.ahead && job.op !== "Pull") {
    await step("Push", ["-c", "remote." + remote + ".mirror=false", "push", "--progress",
      "--no-follow-tags", "--recurse-submodules=no", "--", remote, s.head + ":" + target]);
  } else if (job.op === "Push" && s.behind) throw Error("behind");
}
