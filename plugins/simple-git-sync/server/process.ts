import { spawn } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import type { Job, Options } from "../shared/sync";

export type Control = { job: Job; options: Options; signal: AbortSignal };

export function run(cwd: string, args: string[], control?: Control, network = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const { signal, job, options } = control ?? {};
    if (signal?.aborted) return reject(Error("cancelled"));
    const windows = process.platform === "win32";
    const child = spawn("git", args, {
      cwd, windowsHide: true, detached: !windows,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" },
    });
    let output = "", reason = "", pending = "";
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let cleanup: Promise<void> | undefined;
    function stop(message: string) {
      if (reason || !child.pid) return;
      reason = message;
      const pid = child.pid;
      if (windows) {
        cleanup = new Promise(done => {
          const killer = spawn("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
          killer.on("error", () => child.kill());
          killer.on("close", code => { if (code) child.kill(); done(); });
        });
      } else {
        const kill = (s: NodeJS.Signals) => { try { process.kill(-pid, s); } catch {} };
        kill("SIGTERM");
        killTimer = setTimeout(() => kill("SIGKILL"), 3000);
      }
    }
    function arm(seconds: number, message: string) {
      clearTimeout(watchdog);
      if (seconds) watchdog = setTimeout(() => stop(message), seconds * 1000);
    }
    const abort = () => stop("cancelled");
    signal?.addEventListener("abort", abort);
    if (!control) arm(120, "status-timeout");
    // A silent Git process may already be transferring data. Start the idle clock only on progress.
    const decoder = new StringDecoder();
    function record(line: string) {
      if (!job || !line.trim()) return;
      const match = line.match(/(Enumerating|Counting|Compressing|Writing|Receiving|Resolving|Updating|Filtering|Uploading|Downloading)[^%]*?([0-9]{1,3})%/i);
      if (match && network) {
        job.percent = Number(match[2]);
        arm(job.percent === 100 ? 0 : options!.idle, "idle-timeout");
      }
      const safe = line.replace(/\S+:\/\/\S+|\S+@\S+:\S+|(?:[A-Z]:[\\/]|\/)[^\s]+/gi, "[…]")
        .replace(/(authorization|password|token|secret|credential|api.key)\b.*/ig, "$1 […]")
        .replace(/[\x00-\x1f]/g, "").slice(0, 320);
      job.log.push(safe);
      if (job.log.length > 40) job.log.shift();
    }
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (control) chunk.split(/[\r\n]/).forEach(record);
      else output += chunk;
    });
    child.stderr.on("data", chunk => {
      const lines = (pending + decoder.write(chunk)).split(/[\r\n]/);
      pending = lines.pop()!.slice(-1024);
      lines.forEach(record);
    });
    child.on("error", () => { reason ||= "git-unavailable"; });
    child.on("close", async code => {
      clearTimeout(watchdog);
      clearTimeout(killTimer);
      signal?.removeEventListener("abort", abort);
      await cleanup;
      record(pending + decoder.end());
      clearTimeout(watchdog);
      if (reason || code !== 0) reject(Error(reason || "git-failed"));
      else resolve(output.trimEnd());
    });
  });
}
