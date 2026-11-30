// Test of the vault layout (server/cofre.ts) on a throw-away vault: bun scripts/test-cofre.ts
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate, readNote, refreshIndex, scan } from "../server/cofre";

const v = mkdtempSync(join(tmpdir(), "cofre-"));
const w = (rel: string, text: string) => { mkdirSync(join(v, rel, ".."), { recursive: true }); writeFileSync(join(v, rel), text); };
w("10-Tarefas/loja/_Pedido.md", "---\ntipo: pedido\nprojeto: Loja\nstatus: em andamento\n---\n# Loja online\n## Pedido\nx\n");
w("10-Tarefas/loja/T1 - Banco.md", "---\ntipo: tarefa\npedido: loja\ndono: igor\nstatus: concluida\n---\n# Banco\n");
w("10-Tarefas/loja/T2 - Telas.md", "---\ntipo: tarefa\npedido: loja\ndono: pedro\nstatus: pendente\ndepende: [T1]\n---\n# Telas\n");
w("10-Tarefas/demo/_Pedido.md", "---\ntipo: pedido\nstatus: concluido\n---\n# Demo\n");
w("90-Relatorios/2026-01-01 loja.md", "# Relatório\n");
w("00-Pedidos/novo.md", "---\nstatus: pronto\nprojeto: loja\n---\n# Novo pedido\n");
await Bun.sleep(5200);   // notes written in the last 5 s are left alone on purpose

w("Projetos/Solto/Pedidos/sem-pedido/T1 - X.md", "---\ntipo: tarefa\ndono: igor\nstatus: concluida\n---\n# X\n");
await Bun.sleep(5200);
const ok = (c: unknown, m: string) => { if (!c) { console.error("FAIL " + m); process.exit(1); } console.log("ok   " + m); };
const dry = migrate(v, false);
ok(dry.moves.length === 3 && existsSync(join(v, "10-Tarefas/loja")), "dry run lists 3 moves and moves nothing");
process.env.HOME = process.env.USERPROFILE = v;   // the backup goes to ~/.escritorio-virtual
const r = migrate(v, true);
ok(r.backup && existsSync(r.backup), "backup created");
ok(existsSync(join(v, "Projetos/Loja/Pedidos/loja/T1 - Banco.md")) && existsSync(join(v, "Arquivo/demo/_Pedido.md")), "request moved to its project; one with no project archived");
ok(existsSync(join(v, "Projetos/Loja/Relatorios/2026-01-01 loja.md")), "report moved with its project");
await Bun.sleep(5200); refreshIndex(v);
const t = readNote(join(v, "Projetos/Loja/Pedidos/loja/T2 - Telas.md"))!;
ok(t.meta.projeto === "Loja" && t.meta.pedido === "loja" && t.meta.dono === "pedro", "properties hold links but read back as plain text");
ok(/\[\[Equipe\/pedro\|pedro\]\]/.test(readFileSync(t.path, "utf8")), "dono is a wikilink on disk");
ok(/\[\[00-Pedidos\/novo/.test(readFileSync(join(v, "Projetos/Loja/Loja.md"), "utf8")), "hub lists the queued request from 00-Pedidos");
const cv = JSON.parse(readFileSync(join(v, "Projetos/Loja/Mapa.canvas"), "utf8"));
ok(cv.nodes.length === 4 && cv.edges.length === 3, "canvas: hub + request + 2 tasks, edges follow depende");
cv.nodes[0].x = 777; writeFileSync(join(v, "Projetos/Loja/Mapa.canvas"), JSON.stringify(cv)); refreshIndex(v);
ok(JSON.parse(readFileSync(join(v, "Projetos/Loja/Mapa.canvas"), "utf8")).nodes[0].x === 777, "a node moved by the user stays where it is");
const before = readFileSync(join(v, "Painel Geral.md"), "utf8"); refreshIndex(v);
ok(before === readFileSync(join(v, "Painel Geral.md"), "utf8"), "refreshIndex is idempotent");
ok(existsSync(join(v, "Projetos/Solto/Pedidos/sem-pedido/_Pedido.md")) && readNote(join(v, "Projetos/Solto/Pedidos/sem-pedido/_Pedido.md"))!.meta.status === "concluido", "a request folder without _Pedido.md gets one");
ok(scan(v).length === 2 && scan(v).find(p => p.name === "Loja")!.requests[0].tasks.length === 2, "scan finds the project");
rmSync(v, { recursive: true, force: true });
console.log("all passed");
