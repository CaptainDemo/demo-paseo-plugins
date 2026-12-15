import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { label, preferences } from "../shared/sync.ts";
import { discover, inspect } from "../server/repository.ts";
import { Tasks } from "../server/tasks.ts";
import { run as processGit } from "../server/process.ts";

const options = preferences.schema.parse({});
const git = (cwd, ...args) => execFileSync("git", ["-c","user.name=Test","-c","user.email=test@example.invalid",
  "-c","commit.gpgSign=false", ...args], { cwd, encoding:"utf8", stdio:["ignore","pipe","pipe"] }).trim();

test("defaults and independent header fields", () => {
  assert.equal(options.language, "auto");
  assert.equal(options.confirm, false);
  assert.equal(options.policy, "ff");
  assert.equal(options.total, 0);
  const repo = {branch:"main",upstream:"origin/main",ahead:1,behind:0,changes:2};
  assert.equal(label(repo, null, options), "main ↑1 ↓0 ●2");
  assert.equal(label(repo, null, {...options, branch:false, changes:false}), "↑1 ↓0");
  assert.equal(label(null, {op:"Push",active:true,percent:33}, options), "Push 33%");
});

test("local bare upstream, concurrent edits and linked worktrees", {timeout:120000}, async t => {
  const tmp = mkdtempSync(join(tmpdir(), "同步 test "));
  const a = join(tmp,"a"), b = join(tmp,"b"), wt = join(tmp,"wt");
  const tasks = new Tasks();
  t.after(() => { tasks.dispose(); rmSync(tmp,{recursive:true,force:true,maxRetries:5}); });
  git(tmp,"init","--bare","-b","main","remote.git");
  git(tmp,"clone","remote.git","a");
  function change(dir, file, contents) {
    writeFileSync(join(dir,file),contents);
    git(dir,"add",file);
    git(dir,"commit","-m","test");
  }
  change(a,"local","initial");
  git(a,"push","-u","origin","main");
  git(tmp,"clone","remote.git","b");
  const repo = await discover(a);
  const run = async (op, config = options, expected) => {
    const id = tasks.start(repo,op,expected ?? await inspect(repo),config,false);
    const job = tasks.snapshot(repo.root).jobs[0];
    assert.equal(job.id,id);
    while(job.active) await wait(30);
    return job;
  };
  const ok = job => assert.equal(job.phase,"done",job.log.join("\n"));
  const initial = await inspect(repo);
  assert.throws(()=>tasks.start(repo,"Sync",initial,{...options,confirm:true},false),/confirmation/);
  writeFileSync(join(a,"local"),"my edit");
  change(b,"other","new");
  git(b,"push");
  ok(await run("Sync",{...options,policy:"fetch"}));
  assert.equal((await inspect(repo)).behind,1);
  ok(await run("Sync"));
  assert.equal(readFileSync(join(a,"local"),"utf8"),"my edit");
  assert.equal(readFileSync(join(a,"other"),"utf8"),"new");
  assert.equal((await inspect(repo)).changes,1);
  change(a,"more","publish");
  assert.equal((await run("Push",options,initial)).phase,"failed");
  ok(await run("Push"));
  git(b,"pull","--ff-only");
  change(b,"local","incoming");
  git(b,"push");
  const head = git(a,"rev-parse","HEAD");
  assert.equal((await run("Pull")).phase,"failed");
  assert.equal(git(a,"rev-parse","HEAD"),head);
  assert.equal(readFileSync(join(a,"local"),"utf8"),"my edit");
  change(a,"third","diverge");
  assert.ok((await run("Sync")).log.includes("diverged"));
  git(a,"worktree","add","-b","sibling",wt);
  const other = await discover(wt);
  assert.equal(other.key,repo.key);
  const state = await inspect(other);
  assert.equal(state.upstream,"");
  const current = await inspect(repo);
  tasks.start(repo,"Fetch",current,options,false);
  const id = tasks.start(other,"Fetch",state,options,false);
  assert.equal(tasks.snapshot(other.root).jobs[0].phase,"queued");
  assert.equal(tasks.cancel(other.root,id),true);
  assert.equal(tasks.snapshot(other.root).jobs[0].phase,"cancelled");
  while(tasks.snapshot(repo.root).jobs[0].active) await wait(30);
  git(wt,"switch","--detach");
  assert.equal((await inspect(other)).branch,"");
});

test("cancel an active Git process and detect stalled progress", {timeout:30000}, async t => {
  const tmp = mkdtempSync(join(tmpdir(), "sync-process-"));
  t.after(() => rmSync(tmp,{recursive:true,force:true,maxRetries:5}));
  for (const cancel of [true, false]) {
    const started = Date.now();
    const controller = new AbortController();
    const job = {log:[]};
    const pending = processGit(tmp, ["-c",
      "alias.progress-test=!echo 'Writing objects: 10% https://example.invalid/private' >&2 && sleep 8", "progress-test"],
      { options:{...options,idle:1}, job, signal:controller.signal }, true);
    const result = assert.rejects(pending,cancel ? /cancelled/ : /idle-timeout/);
    if (cancel) setTimeout(()=>controller.abort(),500);
    await result;
    assert.ok(Date.now() - started < 7000, "Git subprocess did not stop before natural exit");
    if (!cancel) assert.equal(job.percent,10);
    assert.ok(!job.log.join("").includes("example.invalid"));
  }
});

test("package includes the two runtime entries and their sources", () => {
  const [pack] = JSON.parse(execFileSync(process.execPath,[process.env.npm_execpath,"pack","--dry-run","--json","--ignore-scripts"],{encoding:"utf8"}));
  const paths = pack.files.map(file=>file.path);
  for(const path of ["paseo-plugin.json","OVERVIEW.md","index.client.tsx","index.server.ts","shared/sync.ts",
    "server/tasks.ts","server/repository.ts","server/process.ts","client/menu.tsx","client/settings.tsx"]) assert.ok(paths.includes(path),path);
  assert.ok(!paths.some(path=>path.startsWith("dist/")));
});
