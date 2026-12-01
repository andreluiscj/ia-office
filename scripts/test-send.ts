// Test of the hook gate (hooks/send.ts): which sessions get reported to the Office.
// Starts a throw-away local server, runs the hook with different environments and counts the requests. No tokens, no network.
// Uso: bun scripts/test-send.ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const home = mkdtempSync(join(tmpdir(), "send-"));   // the hook writes its diagnostic line under ~/.escritorio-virtual
let hits = 0;
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch() { hits++; return new Response("ok"); } });
const url = `http://127.0.0.1:${server.port}/events`;
const hook = join(import.meta.dir, "..", "hooks", "send.ts");
const body = JSON.stringify({ hook_event_name: "SubagentStart", session_id: "s", agent_id: "a", agent_type: "office-dev" });

async function run(env: Record<string, string>): Promise<number> {
  const before = hits;
  const base = { ...process.env, HOME: home, USERPROFILE: home, ESCRITORIO_URL: url } as Record<string, string | undefined>;
  for (const k of ["CLAUDE_OFFICE", "CLAUDE_CODE_ENTRYPOINT", "OFFICE_IGNORE_VSCODE"]) delete base[k];
  const p = Bun.spawn([process.execPath, hook], { stdin: new Blob([body]), env: { ...base, ...env }, stdout: "ignore", stderr: "ignore" });
  await p.exited;
  return hits - before;
}
const ok = (c: unknown, m: string) => { if (!c) { console.error("FAIL " + m); server.stop(true); rmSync(home, { recursive: true, force: true }); process.exit(1); } console.log("ok   " + m); };

ok(await run({}) === 0, "plain session (no marker) is ignored");
ok(await run({ CLAUDE_CODE_ENTRYPOINT: "cli" }) === 0, "terminal session without --office is ignored");
ok(await run({ CLAUDE_OFFICE: "1" }) === 1, "claude --office session is reported");
ok(await run({ CLAUDE_CODE_ENTRYPOINT: "claude-vscode" }) === 1, "VS Code session (and its subagents) is reported");
ok(await run({ CLAUDE_CODE_ENTRYPOINT: "claude-vscode", OFFICE_IGNORE_VSCODE: "1" }) === 0, "OFFICE_IGNORE_VSCODE=1 keeps VS Code out");
ok(await run({ CLAUDE_OFFICE: "1", CLAUDE_CODE_ENTRYPOINT: "claude-vscode", OFFICE_IGNORE_VSCODE: "1" }) === 1, "--office still wins over the VS Code opt-out");

server.stop(true);
rmSync(home, { recursive: true, force: true });
console.log("Todos os testes passaram.");
