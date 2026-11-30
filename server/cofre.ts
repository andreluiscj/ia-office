// Obsidian vault layout: one folder per project, plus an overview. Zero tokens: everything here is plain file work.
//
//   00-Pedidos/                       inbox: requests you write (the executor reads it)
//   Painel Geral.md, Mapa Geral.canvas   overview of all projects
//   Projetos/<projeto>/<projeto>.md   hub note (auto list of requests, reports, inbox)
//   Projetos/<projeto>/Pedidos/<slug>/_Pedido.md + T<n> - <title>.md
//   Projetos/<projeto>/Relatorios/    final reports
//   Projetos/<projeto>/Mapa.canvas, Tarefas.base
//   Equipe/<agente>.md                tasks per agent
//   Arquivo/                          old demos and tests (not read by the Tasks page)
//
// refreshIndex() is idempotent (writes only when content changes), so it is safe to call on every executor tick.
// migrate() moves the old 10-Tarefas/<slug> layout into Projetos/ (dry run by default).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

// ---- frontmatter (flat key: value; our own notes, so a full YAML parser is not needed)
export type Note = { path: string; meta: Record<string, string>; body: string; raw: string };

/** `"[[a/b|alias]]"` -> `alias`, `"[[Proj]]"` -> `Proj`, `"x"` -> `x`. Properties hold links so the Graph view sees them; code wants plain text. */
export function clean(v: string): string {
  let s = v.trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  const m = s.match(/^\[\[([^\]]*)\]\]$/);
  if (m) { const [t, a] = m[1].split("|"); s = (a ?? t.split("/").pop() ?? t).trim(); }
  return s;
}
export function readNote(path: string): Note | null {
  const raw = readFileSync(path, "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) { const kv = line.match(/^([\w-]+):\s*(.*)$/); if (kv) meta[kv[1]] = clean(kv[2]); }
  return { path, meta, body: m[2], raw };
}
export function setMeta(path: string, changes: Record<string, string>) {
  const raw = readFileSync(path, "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return;
  let fm = m[1];
  for (const [k, v] of Object.entries(changes)) {
    const re = new RegExp(`^${k}:.*$`, "m");
    fm = re.test(fm) ? fm.replace(re, () => `${k}: ${v}`) : `${fm}\n${k}: ${v}`;
  }
  writeFileSync(path, raw.replace(m[0], () => `---\n${fm}\n---`));
}
export const now = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

// ---- helpers
const safe = (s: string) => s.replace(/[\\/:*?"<>|#^\[\]]/g, "-").replace(/\s+/g, " ").trim().slice(0, 80);
const isDir = (p: string) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const mtime = (p: string) => { try { return statSync(p).mtimeMs; } catch { return 0; } };
const ls = (d: string) => { try { return readdirSync(d); } catch { return []; } };
const h1 = (body: string, fallback: string) => body.match(/^#\s+(.+)$/m)?.[1].trim() ?? fallback;
const link = (path: string, label: string) => `[[${path.replace(/\.md$/, "")}|${label.replace(/[|\]]/g, " ")}]]`;
const q = (s: string) => `"${s.replace(/"/g, "'")}"`;
const DONE = /^(concluid[oa])$/;
const AUTO_A = "<!-- office:auto -->", AUTO_B = "<!-- /office:auto -->";

function writeIfChanged(path: string, text: string) {
  try { if (readFileSync(path, "utf8") === text) return false; } catch {}
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return true;
}
/** Replaces the auto block of a note (creating the note from `head` when missing); text outside the block is the user's. */
function writeAuto(path: string, head: string, block: string) {
  const full = `${AUTO_A}\n${block.trim()}\n${AUTO_B}`;
  let cur = ""; try { cur = readFileSync(path, "utf8"); } catch {}
  if (!cur) return writeIfChanged(path, `${head}\n${full}\n`);
  const i = cur.indexOf(AUTO_A), j = cur.indexOf(AUTO_B);
  return writeIfChanged(path, i >= 0 && j > i ? cur.slice(0, i) + full + cur.slice(j + AUTO_B.length) : `${cur.trimEnd()}\n\n${full}\n`);
}

// ---- scanning
type Task = { file: string; rel: string; title: string; meta: Record<string, string> };
type Req = { slug: string; rel: string; title: string; meta: Record<string, string>; tasks: Task[]; updated: number };
type Proj = { name: string; requests: Req[]; reports: string[]; queued: { rel: string; title: string; status: string }[] };

function readReq(vault: string, relDir: string): Req | null {
  const dir = join(vault, relDir), head = existsSync(join(dir, "_Pedido.md")) ? readNote(join(dir, "_Pedido.md")) : null;
  const slug = relDir.split("/").pop()!;
  const tasks = ls(dir).filter(f => f.endsWith(".md") && f !== "_Pedido.md" && !f.startsWith("_")).map(f => {
    const n = readNote(join(dir, f));
    return n ? { file: f, rel: `${relDir}/${f}`, title: h1(n.body, f.slice(0, -3)), meta: n.meta } : null;
  }).filter(Boolean) as Task[];
  tasks.sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));
  if (!head && !tasks.length) return null;
  return { slug, rel: relDir, title: head ? h1(head.body, slug) : slug, meta: head?.meta ?? {}, tasks, updated: Math.max(mtime(join(dir, "_Pedido.md")), ...tasks.map(t => mtime(join(vault, t.rel)))) };
}

export function scan(vault: string): Proj[] {
  const byKey = new Map<string, Proj>();
  const get = (name: string) => {
    const display = safe(name) || "Sem projeto", k = display.toLowerCase();
    if (!byKey.has(k)) byKey.set(k, { name: display, requests: [], reports: [], queued: [] });
    return byKey.get(k)!;
  };
  for (const p of ls(join(vault, "Projetos"))) {
    if (!isDir(join(vault, "Projetos", p))) continue;
    const P = get(p);
    for (const s of ls(join(vault, "Projetos", p, "Pedidos"))) { const r = isDir(join(vault, "Projetos", p, "Pedidos", s)) && readReq(vault, `Projetos/${p}/Pedidos/${s}`); if (r) P.requests.push(r); }
    for (const f of ls(join(vault, "Projetos", p, "Relatorios"))) if (f.endsWith(".md")) P.reports.push(`Projetos/${p}/Relatorios/${f}`);
  }
  for (const f of ls(join(vault, "00-Pedidos"))) {
    if (!f.endsWith(".md") || f.startsWith("_")) continue;
    const n = readNote(join(vault, "00-Pedidos", f));
    if (n && n.meta.projeto) get(n.meta.projeto).queued.push({ rel: `00-Pedidos/${f}`, title: h1(n.body, f.slice(0, -3)), status: n.meta.status ?? "" });
  }
  for (const P of byKey.values()) P.requests.sort((a, b) => b.updated - a.updated);
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ---- generated notes
const hubPath = (p: Proj) => `Projetos/${p.name}/${p.name}`;
const progress = (r: Req) => `${r.tasks.filter(t => DONE.test(t.meta.status ?? "")).length}/${r.tasks.length}`;

function hub(vault: string, p: Proj) {
  const lines = ["## Pedidos", ...(p.requests.length ? p.requests.map(r => `- ${link(`${r.rel}/_Pedido`, r.title)} — ${r.meta.status || "sem status"} · ${progress(r)} tarefas`) : ["- (nenhum ainda)"])];
  if (p.queued.length) lines.push("", "## Na fila (00-Pedidos)", ...p.queued.map(x => `- ${link(x.rel, x.title)} — ${x.status || "sem status"}`));
  if (p.reports.length) lines.push("", "## Relatórios", ...p.reports.map(r => `- ${link(r, r.split("/").pop()!.replace(/\.md$/, ""))}`));
  lines.push("", `Mapa: [[Projetos/${p.name}/Mapa.canvas|Mapa do projeto]] · Tarefas: [[Projetos/${p.name}/Tarefas.base|Tabela de tarefas]] · [[Painel Geral]]`);
  return writeAuto(join(vault, hubPath(p) + ".md"), `---\ntipo: projeto\ntags: [projeto]\n---\n# ${p.name}\n`, lines.join("\n"));
}

function panel(vault: string, projs: Proj[], owners: string[]) {
  const lines = ["## Projetos", ...(projs.length ? projs.map(p => {
    const open = p.requests.filter(r => !/^(concluid[oa]|cancelad[oa])$/.test(r.meta.status ?? "")).length;
    return `- ${link(hubPath(p), p.name)} — ${p.requests.length} pedidos (${open} abertos)${p.queued.length ? `, ${p.queued.length} na fila` : ""}`;
  }) : ["- (nenhum projeto ainda)"]),
  "", "## Equipe", ...(owners.length ? owners.map(o => `- ${link(`Equipe/${o}`, o)}`) : ["- (ninguém ainda)"]),
  "", "Mapa: [[Mapa Geral.canvas|Mapa geral]] · Tarefas: [[Quadro.base|Quadro de tarefas]]"];
  return writeAuto(join(vault, "Painel Geral.md"), `---\ntipo: painel\ntags: [painel]\n---\n# Painel Geral\n`, lines.join("\n"));
}

function team(vault: string, projs: Proj[]) {
  const by = new Map<string, Task[]>();
  for (const p of projs) for (const r of p.requests) for (const t of r.tasks) { const o = safe(t.meta.dono ?? ""); if (o) (by.get(o) ?? by.set(o, []).get(o)!).push(t); }
  for (const [o, ts] of by) {
    const recent = ts.sort((a, b) => (b.meta.atualizado ?? "").localeCompare(a.meta.atualizado ?? "")).slice(0, 40);
    writeAuto(join(vault, "Equipe", o + ".md"), `---\ntipo: agente\ntags: [agente]\n---\n# ${o}\n`,
      `## Tarefas (${ts.length})\n` + recent.map(t => `- ${link(t.rel, t.title)} — ${t.meta.status ?? ""}`).join("\n"));
  }
  return [...by.keys()].sort();
}

// ---- canvas (positions the user moved are kept; only new nodes get a spot)
const id = (s: string) => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, "0") + s.length.toString(16).padStart(8, "0"); };
const color = (status?: string) => DONE.test(status ?? "") ? "4" : /^(bloquead[oa]|falhou)$/.test(status ?? "") ? "1" : /^(em andamento|pronto|aprovado)$/.test(status ?? "") ? "3" : undefined;
type CNode = { id: string; type: "file"; file: string; x: number; y: number; width: number; height: number; color?: string };
type CEdge = { id: string; fromNode: string; fromSide: string; toNode: string; toSide: string };

function writeCanvas(path: string, nodes: CNode[], edges: CEdge[]) {
  let old: any = {}; try { old = JSON.parse(readFileSync(path, "utf8")); } catch {}
  const pos = new Map<string, { x: number; y: number }>((old.nodes ?? []).map((n: any) => [n.id, { x: n.x, y: n.y }]));
  for (const n of nodes) { const o = pos.get(n.id); if (o) { n.x = o.x; n.y = o.y; } }
  return writeIfChanged(path, JSON.stringify({ nodes, edges }, null, 1) + "\n");
}
const edge = (a: string, b: string, vertical = true): CEdge => ({ id: id(`${a}>${b}`), fromNode: a, fromSide: vertical ? "bottom" : "right", toNode: b, toSide: vertical ? "top" : "left" });

function canvases(vault: string, projs: Proj[]) {
  const all: CNode[] = [], allE: CEdge[] = [];
  projs.forEach((p, pi) => {
    const nodes: CNode[] = [], edges: CEdge[] = [];
    const h: CNode = { id: id(hubPath(p)), type: "file", file: hubPath(p) + ".md", x: 0, y: 0, width: 320, height: 80, color: "6" };
    nodes.push(h);
    p.requests.forEach((r, ri) => {
      const rn: CNode = { id: id(r.rel), type: "file", file: `${r.rel}/_Pedido.md`, x: ri * 380 - ((p.requests.length - 1) * 190), y: 200, width: 320, height: 80, color: color(r.meta.status) };
      nodes.push(rn); edges.push(edge(h.id, rn.id));
      const tn = r.tasks.map((t, ti) => ({ id: id(t.rel), type: "file" as const, file: t.rel, x: rn.x, y: 360 + ti * 110, width: 320, height: 70, color: color(t.meta.status) }));
      nodes.push(...tn);
      tn.forEach((n, ti) => {
        const deps = (r.tasks[ti].meta.depende ?? "").match(/T\d+/g) ?? [];
        const dep = deps.map(d => tn.find((_, k) => r.tasks[k].file.startsWith(d + " "))).filter(Boolean) as CNode[];
        if (!dep.length) edges.push(edge(ti ? tn[ti - 1].id : rn.id, n.id));
        for (const d of dep) edges.push(edge(d.id, n.id));
      });
    });
    writeCanvas(join(vault, "Projetos", p.name, "Mapa.canvas"), nodes, edges);
    const g: CNode = { ...h, x: pi * 420, y: 0 }; all.push(g);
    p.requests.slice(0, 12).forEach((r, ri) => { const n: CNode = { id: id(r.rel + "#geral"), type: "file", file: `${r.rel}/_Pedido.md`, x: g.x, y: 160 + ri * 110, width: 320, height: 70, color: color(r.meta.status) }; all.push(n); allE.push(edge(g.id, n.id)); });
    const b = join(vault, "Projetos", p.name, "Tarefas.base");
    if (!existsSync(b)) writeIfChanged(b, `filters:\n  and:\n    - file.inFolder("Projetos/${p.name}")\n    - 'tipo == "tarefa"'\nviews:\n  - type: table\n    name: Tarefas\n    order:\n      - file.name\n      - pedido\n      - dono\n      - faixa\n      - status\n      - atualizado\n  - type: cards\n    name: Cartões\n`);
  });
  writeCanvas(join(vault, "Mapa Geral.canvas"), all, allE);
}

// ---- links in properties (so the Graph view connects tasks, requests, projects and agents) + obsidian settings
function linkProps(vault: string, projs: Proj[]) {
  const quiet = (f: string) => Date.now() - mtime(join(vault, f)) > 5000;   // do not touch a note an agent is writing right now
  for (const p of projs) for (const r of p.requests) {
    const hubL = q(`[[${hubPath(p)}|${p.name}]]`);
    const head = join(vault, r.rel, "_Pedido.md");
    if (existsSync(head) && quiet(`${r.rel}/_Pedido.md`)) {
      const raw = readFileSync(head, "utf8");
      const ch: Record<string, string> = {};
      if (!raw.includes(hubL)) ch.projeto = hubL;
      if (!/^tags:/m.test(raw)) ch.tags = "[pedido]";
      if (Object.keys(ch).length) setMeta(head, ch);
    }
    for (const t of r.tasks) {
      const f = join(vault, t.rel); if (!quiet(t.rel)) continue;
      const raw = readFileSync(f, "utf8"), ch: Record<string, string> = {};
      const want = { projeto: hubL, pedido: q(`[[${r.rel}/_Pedido|${r.slug}]]`), ...(t.meta.dono ? { dono: q(`[[Equipe/${safe(t.meta.dono)}|${t.meta.dono}]]`) } : {}) };
      for (const [k, v] of Object.entries(want)) if (!raw.includes(`${k}: ${v}`)) ch[k] = v;
      if (!/^tags:/m.test(raw)) ch.tags = "[tarefa]";
      if (Object.keys(ch).length) setMeta(f, ch);
    }
  }
}

const RGB = { projeto: 0xA06CD5, pedido: 0x3B82F6, tarefa: 0x22C55E, agente: 0xF59E0B, relatorio: 0xEF4444 };
function obsidianSettings(vault: string) {
  const dir = join(vault, ".obsidian"); mkdirSync(dir, { recursive: true });
  const rd = (f: string) => { try { return JSON.parse(readFileSync(join(dir, f), "utf8")); } catch { return {}; } };
  const app = rd("app.json"), want = ["graphify-out/", ".claude/", ".impeccable/", "test-results/", "node_modules/"];
  app.userIgnoreFilters = [...new Set([...(app.userIgnoreFilters ?? []), ...want])];
  writeIfChanged(join(dir, "app.json"), JSON.stringify(app, null, 2) + "\n");
  const g = rd("graph.json");
  if (!(g.colorGroups ?? []).length) {   // only the first time: after that the groups are the user's
    g.colorGroups = Object.entries(RGB).map(([t, rgb]) => ({ query: `tag:#${t}`, color: { a: 1, rgb } }));
    g.showOrphans = false; g.linkDistance = 120; g.textFadeMultiplier = -0.5; g.nodeSizeMultiplier = 1.2; g.repelStrength = 12;
    writeIfChanged(join(dir, "graph.json"), JSON.stringify(g, null, 2) + "\n");
  }
}

/** A request folder with tasks but no _Pedido.md (the Lead skipped it): write a minimal one so the request shows up everywhere. */
function ensureRequestNotes(vault: string) {
  for (const p of ls(join(vault, "Projetos"))) for (const s of ls(join(vault, "Projetos", p, "Pedidos"))) {
    const rel = `Projetos/${p}/Pedidos/${s}`, dir = join(vault, rel);
    if (!isDir(dir) || existsSync(join(dir, "_Pedido.md"))) continue;
    const files = ls(dir).filter(f => f.endsWith(".md") && !f.startsWith("_"));
    if (!files.length || Date.now() - Math.max(...files.map(f => mtime(join(dir, f)))) < 5000) continue;
    const st = files.map(f => readNote(join(dir, f))?.meta.status ?? "");
    const status = st.some(x => /^bloquead[oa]$/.test(x)) ? "bloqueado" : st.every(x => DONE.test(x)) ? "concluido" : "em andamento";
    const rep = ls(join(vault, "Projetos", p, "Relatorios")).find(f => f.replace(/\.md$/, "").endsWith(" " + s));
    writeIfChanged(join(dir, "_Pedido.md"), `---\ntipo: pedido\nprojeto: ${p}\nstatus: ${status}\natualizado: ${now()}${rep ? `\nrelatorio: ${q(`[[Projetos/${p}/Relatorios/${rep.replace(/\.md$/, "")}]]`)}` : ""}\n---\n# ${s}\n(Nota criada pelo índice: o Líder não escreveu o _Pedido.md deste pedido.)\n`);
  }
}

export function refreshIndex(vault: string) {
  if (!vault || !existsSync(vault)) return;
  for (const d of ["00-Pedidos", "Projetos", "Equipe", "Arquivo", "90-Relatorios"]) mkdirSync(join(vault, d), { recursive: true });
  ensureRequestNotes(vault);
  const projs = scan(vault);
  linkProps(vault, projs);
  const owners = team(vault, scan(vault));   // second scan: owners come from the freshly linked notes
  for (const p of projs) hub(vault, p);
  panel(vault, projs, owners);
  canvases(vault, projs);
  obsidianSettings(vault);
}

// ---- one-time migration from the flat layout (10-Tarefas/<slug>) to Projetos/<projeto>/Pedidos/<slug>
export type Move = { from: string; to: string };
export function migrate(vault: string, apply: boolean): { moves: Move[]; backup?: string } {
  const moves: Move[] = [];
  const slugs = ls(join(vault, "10-Tarefas")).filter(s => isDir(join(vault, "10-Tarefas", s)));
  const names = new Map<string, string>();   // lower-case project -> first spelling
  const projOf = (slug: string) => { const n = readNote(join(vault, "10-Tarefas", slug, "_Pedido.md")); const v = n?.meta.projeto ?? ""; return v ? (names.get(v.toLowerCase()) ?? (names.set(v.toLowerCase(), safe(v)), safe(v))) : ""; };
  const proj = new Map<string, string>();
  for (const s of slugs) {
    const p = projOf(s); proj.set(s, p);
    moves.push({ from: `10-Tarefas/${s}`, to: p ? `Projetos/${p}/Pedidos/${s}` : `Arquivo/${s}` });
  }
  for (const f of ls(join(vault, "90-Relatorios")).filter(f => f.endsWith(".md"))) {   // "<date> <slug>.md" goes with its project
    const s = slugs.find(x => f.replace(/\.md$/, "").endsWith(" " + x)), p = s && proj.get(s);
    if (p) moves.push({ from: `90-Relatorios/${f}`, to: `Projetos/${p}/Relatorios/${f}` });
  }
  if (!apply) return { moves };
  const backup = join(homedir(), ".escritorio-virtual", "backups", `cofre-${now().replace(/[: ]/g, "-")}`);   // outside the vault, so it never shows in the Graph
  mkdirSync(dirname(backup), { recursive: true });
  cpSync(vault, backup, { recursive: true, filter: s => !/[\\/](graphify-out|node_modules|test-results)([\\/]|$)/.test(s) });
  for (const m of moves) {
    const to = join(vault, m.to); if (existsSync(to)) throw new Error(`target exists: ${m.to}`);
    mkdirSync(dirname(to), { recursive: true });
    renameSync(join(vault, m.from), to);
    if (m.from.startsWith("90-Relatorios/")) {   // reports get a header so the Graph links them to their project
      const p = m.to.split("/")[1], raw = readFileSync(to, "utf8");
      if (!raw.startsWith("---")) writeFileSync(to, `---\ntipo: relatorio\nprojeto: ${q(`[[${hubPath({ name: p } as Proj)}|${p}]]`)}\ntags: [relatorio]\n---\n${raw}`);
    }
  }
  for (const m of moves.filter(x => x.from.startsWith("90-Relatorios/"))) {   // keep `relatorio: [[90-Relatorios/...]]` in the request notes pointing at the moved report
    const oldL = `[[${m.from.replace(/\.md$/, "")}`, newL = `[[${m.to.replace(/\.md$/, "")}`, root = join(vault, m.to.split("/").slice(0, 2).join("/"), "Pedidos");
    for (const s of ls(root)) { const f = join(root, s, "_Pedido.md"); if (existsSync(f)) { const raw = readFileSync(f, "utf8"); if (raw.includes(oldL)) writeFileSync(f, raw.split(oldL).join(newL)); } }
  }
  try { rmdirSync(join(vault, "10-Tarefas")); } catch {}   // only when empty
  refreshIndex(vault);
  return { moves, backup };
}

if (import.meta.main) {
  const [vault, flag] = [process.argv[2], process.argv[3]];
  if (!vault) { console.log("usage: cofre.ts <vault> [--apply]   (without --apply it only lists what would move)"); process.exit(1); }
  const r = migrate(vault, flag === "--apply");
  for (const m of r.moves) console.log(`${flag === "--apply" ? "moved" : "would move"}: ${m.from} -> ${m.to}`);
  if (r.backup) console.log(`backup: ${r.backup}`);
  if (!r.moves.length) { refreshIndex(vault); console.log("nothing to move; index refreshed"); }
}
