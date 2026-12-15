import { randomUUID } from "node:crypto";
import { execute, type Repo } from "./repository.ts";
import type { Job, Options, Operation, State } from "../shared/sync";

export class Tasks {
  private queues = new Map<string, Promise<void>>();
  private active = new Map<string, AbortController>();
  private history = new Map<string, Job[]>();
  private fetched = new Map<string, number>();
  private previous = new Map<string, State>();

  snapshot(root: string) {
    return { jobs: this.history.get(root) ?? [], fetched: this.fetched.get(root) ?? null };
  }
  pendingState(root: string) {
    return this.previous.get(root) ?? null;
  }
  cancel(root: string, id: string) {
    const task = this.snapshot(root).jobs.find(j => j.id === id && j.active);
    if (!task) return false;
    this.active.get(id)?.abort();
    if (task.phase === "queued") {
      task.phase = "cancelled";
      task.active = false;
    } else task.phase = "cancelling";
    return true;
  }
  dispose() { for (const c of this.active.values()) c.abort(); }

  start(repo: Repo, op: Operation, expected: State, options: Options, confirmed: boolean) {
    if (op === "Sync" && options.confirm && !confirmed) throw Error("confirmation-required");
    const jobs = this.snapshot(repo.root).jobs;
    if (jobs.some(j => j.active)) throw Error("busy");
    const job: Job = { id: randomUUID(), op, phase: "queued", active: true, log: [], started: Date.now(), percent: null };
    this.history.set(repo.root, [job, ...jobs.slice(0, 19)]);
    this.previous.set(repo.root, expected);
    const controller = new AbortController();
    this.active.set(job.id, controller);
    const next = (this.queues.get(repo.key) ?? Promise.resolve()).then(async () => {
      let timedOut = false;
      const timer = options.total ? setTimeout(() => { timedOut = true; controller.abort(); }, options.total * 60000) : undefined;
      try {
        if (!job.active) return;
        job.phase = "checking";
        await execute(repo, expected, { options, job, signal: controller.signal },
          () => this.fetched.set(repo.root, Date.now()));
        job.phase = "done";
      } catch (err) {
        job.phase = controller.signal.aborted && !timedOut ? "cancelled" : "failed";
        if (job.phase === "failed") job.log.push(timedOut ? "total-timeout" : (err as Error).message);
      } finally {
        clearTimeout(timer);
        job.active = false;
        this.active.delete(job.id);
        if (this.queues.get(repo.key) === next) this.queues.delete(repo.key);
      }
    });
    this.queues.set(repo.key, next);
    return job.id;
  }
}
