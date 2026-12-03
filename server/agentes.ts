// A equipe do Office vem de arquivos fáceis de editar:
//  - company/empresa.json         nome da empresa, seu nome e os setores
//  - company/agents/<id>.md       um arquivo por agente: nome, cargo, aparência e todo o conhecimento (prompt)
// Nos textos dá para usar {{usuario}}, {{empresa}}, {{lider}}, {{arquiteto}}, {{dev}},
// {{seguranca}} e {{revisor}}: viram o nome atual de cada um ao instalar no Claude Code.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { getMeta, setMeta } from "./db";

export const COMPANY_DIR = join(import.meta.dir, "..", "company");
export const AGENTS_SRC = join(COMPANY_DIR, "agents");
const CLAUDE = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
export const AGENTS_DEST = join(CLAUDE, "agents");
export const SKILLS_SRC = join(COMPANY_DIR, "skills");
export const SKILLS_DEST = join(CLAUDE, "skills");

/** Campos usados só pelo Office (o Claude Code não precisa deles). */
const OFFICE_KEYS = ["nome", "cargo", "setor", "resumo", "cor", "cabelo", "pele"];

export type AgentDoc = { id: string; file: string; meta: Record<string, string>; text: string };
export type Empresa = { empresa: string; usuario: string; cofre: string; setores: { id: string; nome: string }[] };

function readFrontmatter(text: string) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const meta: Record<string, string> = {};
  if (!m) return meta;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('"') && v.endsWith('"')) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } }
    else if (v.startsWith("'") && v.endsWith("'")) v = v.slice(1, -1).replace(/''/g, "'");
    meta[kv[1]] = v;
  }
  return meta;
}

let gitName: string | null = null;
function gitUserName() {
  if (gitName !== null) return gitName;
  gitName = "";
  try {
    const p = Bun.spawnSync(["git", "config", "--global", "user.name"], { stdout: "pipe", stderr: "ignore" });
    gitName = p.stdout.toString().trim();
  } catch {}
  return gitName;
}

export function empresa(): Empresa {
  let e: Partial<Empresa> = {};
  try { e = JSON.parse(readFileSync(join(COMPANY_DIR, "empresa.json"), "utf8")); } catch {}
  return {
    empresa: e.empresa?.trim() || "Office",
    usuario: e.usuario?.trim() || gitUserName() || "Usuário",
    cofre: e.cofre?.trim() ?? "",
    setores: e.setores ?? [],
  };
}

export function agentDocs(): AgentDoc[] {
  if (!existsSync(AGENTS_SRC)) return [];
  const ORDER = ["office-ceo", "office-architect", "office-dev", "office-designer", "office-security", "office-reviewer"];
  const rank = (f: string) => { const i = ORDER.indexOf(f.slice(0, -3)); return i < 0 ? 99 : i; };
  return readdirSync(AGENTS_SRC).filter(f => f.endsWith(".md")).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(f => {
    const file = join(AGENTS_SRC, f);
    const text = readFileSync(file, "utf8");
    return { id: f.slice(0, -3), file, meta: readFrontmatter(text), text };
  });
}

/** Valores dos {{marcadores}}: {{arquiteto}} = nome do agente office-architect, e assim por diante. */
export function variables(docs = agentDocs(), e = empresa()) {
  const vars: Record<string, string> = { usuario: e.usuario, empresa: e.empresa };
  const ALIAS: Record<string, string> = { ceo: "lider", architect: "arquiteto", dev: "dev", security: "seguranca", reviewer: "revisor" };   // {{lider}} = office-ceo etc.
  const key = (id: string) => { const k = id.replace(/^(empresa|office)-/, ""); return ALIAS[k] ?? k; };
  for (const d of docs) vars[key(d.id)] = d.meta.nome || d.id;
  for (const d of docs) vars[key(d.id)] = fill(vars[key(d.id)], vars);
  return vars;
}

export function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{\s*([a-z_-]+)\s*\}\}/gi, (all, k) => vars[k.toLowerCase()] ?? all);
}

/** Como a equipe usa o Codex. "light" (padrão: supervisiona e gera imagens) não acrescenta nada: já é o que os playbooks dizem. */
export type CodexMode = "off" | "light" | "normal";
export const codexMode = (): CodexMode => { const m = getMeta("codex_mode"); return m === "off" || m === "normal" ? m : "light"; };
export const setCodexMode = (m: CodexMode) => setMeta("codex_mode", m);
const CODEX_POLICY: Record<CodexMode, string> = {
  light: "",
  off: `

## Codex policy (set in Settings)
Do not use Codex in this project: no \`codex exec\`, no second-opinion review and no GPT/Codex image generation. This overrides any playbook that mentions Codex. Write "Codex: off" where a report would show its result, and use hand-made SVG for images.
`,
  normal: `

## Codex policy (set in Settings)
Codex is a full second engine, as capable as Claude Code. Delegate self-contained slices (implementation, tests, reviews) with \`codex exec --sandbox workspace-write --skip-git-repo-check "<task>"\`, and switch to it when Claude's usage limit is close. Ask Codex for the adversarial review on T2 as well as T3. You still own the result: read the diff and run the checks before you accept anything it did. If Codex is unavailable, continue with Claude and say so in the report.
`,
};

/** Preferências do usuário que valem em todo projeto: <cofre>/Preferencias.md, visível e editável no Obsidian.
 *  Entram no texto de todos os agentes (sem gastar uma chamada de ferramenta e sem depender de alguém lembrar de ler).
 *  Só os itens "- " da seção "Valem para todos os projetos", com limite de tamanho porque todo agente paga por eles. */
export const PREFS_FILE = "Preferencias.md";
const PREFS_SECTION = "## Valem para todos os projetos";
export function preferences(dir = empresa().cofre) {
  if (!dir) return "";
  let text = "";
  try { text = readFileSync(join(dir, PREFS_FILE), "utf8"); } catch { return ""; }
  const section = text.split(/^(?=## )/m).find(s => s.startsWith(PREFS_SECTION)) ?? "";
  const items = section.split(/\r?\n/).filter(l => l.startsWith("- ")).slice(0, 30).map(l => l.slice(0, 220));
  if (!items.length) return "";
  return `

## {{usuario}}'s standing preferences (every project)
{{usuario}} already taught these: follow them without asking again. A request that says otherwise wins for that request. Source: \`${dir.replace(/\\/g, "/")}/${PREFS_FILE}\`.
${items.join("\n")}
`;
}

/** Arquivo do agente no formato do Claude Code: sem os campos do Office e com os nomes preenchidos. */
export function renderForClaude(doc: AgentDoc, vars: Record<string, string>, prefs = preferences()) {
  const policy = CODEX_POLICY[codexMode()] + prefs;
  const m = doc.text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return fill(doc.text + policy, vars);
  const fm = m[1].split(/\r?\n/).filter(l => {
    if (/^\s*#/.test(l)) return false;
    const k = l.match(/^([A-Za-z_-]+):/)?.[1];
    return !k || !OFFICE_KEYS.includes(k);
  }).join("\n");
  return fill(`---\n${fm}\n---\n${doc.text.slice(m[0].length)}${policy}`, vars);
}

/** Copia os agentes (já preenchidos) para ~/.claude/agents. Devolve os ids instalados. */
export function syncAgents() {
  const docs = agentDocs(), vars = variables(docs);
  mkdirSync(AGENTS_DEST, { recursive: true });
  for (const d of docs) writeFileSync(join(AGENTS_DEST, `${d.id}.md`), renderForClaude(d, vars));
  // agentes antigos do Office (empresa-* / office-*) que não existem mais em company/agents saem do Claude Code
  const ids = new Set(docs.map(d => d.id));
  for (const f of readdirSync(AGENTS_DEST)) if (/^(empresa|office)-.*\.md$/.test(f) && !ids.has(f.slice(0, -3))) rmSync(join(AGENTS_DEST, f));
  syncSkills();
  return docs.map(d => d.id);
}

/** Conectores (MCP) que a equipe usa. Os outros ficam fora das sessões do Office: cada um custa contexto em todo agente. */
export const OFFICE_MCP = ["graphify", "context7", "21st", "profitize"];
export const OFFICE_MCP_FILE = join(homedir(), ".escritorio-virtual", "office-mcp.json");

/** Grava a lista enxuta de conectores, lida do ~/.claude.json, para o `claude --office` usar com --strict-mcp-config. */
export function writeOfficeMcp() {
  const all = JSON.parse(readFileSync(join(homedir(), ".claude.json"), "utf8")).mcpServers ?? {};
  const mcpServers = Object.fromEntries(OFFICE_MCP.filter(k => all[k]).map(k => [k, all[k]]));
  mkdirSync(join(homedir(), ".escritorio-virtual"), { recursive: true });
  writeFileSync(OFFICE_MCP_FILE, JSON.stringify({ mcpServers }));
  return OFFICE_MCP_FILE;
}

/** Cofre do Obsidian: o Líder grava nele pedidos, tarefas com status e relatórios (fila visível).
 *  O caminho vai para o ambiente (OFFICE_VAULT) pelo lançador; o hook do Líder só libera escrita ali. */
export const OFFICE_VAULT_FILE = join(homedir(), ".escritorio-virtual", "office-vault.txt");
const QUADRO = `filters:
  and:
    - 'tipo == "tarefa"'
views:
  - type: table
    name: Tarefas
    order:
      - file.name
      - pedido
      - dono
      - faixa
      - status
      - atualizado
  - type: cards
    name: Cartões
`;
const MODELO = `---
status: novo
projeto:
prioridade: normal
---

# Título do pedido

Descreva o que você quer.
`;
const MODELO_PREFS = `# Preferências

O Office lê só os itens da primeira seção, ao abrir o \`claude --office\`. Um item por linha, curto.

${PREFS_SECTION}

## A confirmar
`;
export function prepareVault(dir: string) {
  const p = join(dir, PREFS_FILE); mkdirSync(dir, { recursive: true }); if (!existsSync(p)) writeFileSync(p, MODELO_PREFS);
  for (const d of ["00-Pedidos", "Projetos", "Equipe", "Arquivo", "90-Relatorios"]) mkdirSync(join(dir, d), { recursive: true });   // layout: server/cofre.ts
  const q = join(dir, "Quadro.base"); if (!existsSync(q)) writeFileSync(q, QUADRO);
  const m = join(dir, "00-Pedidos", "_Modelo.md"); if (!existsSync(m)) writeFileSync(m, MODELO);
}
export function writeOfficeVault() {
  const dir = empresa().cofre;
  mkdirSync(join(homedir(), ".escritorio-virtual"), { recursive: true });
  if (!dir) { rmSync(OFFICE_VAULT_FILE, { force: true }); return ""; }
  prepareVault(dir);
  writeFileSync(OFFICE_VAULT_FILE, dir.replace(/\\/g, "/"));
  return dir;
}

/** Plugins desligados só nas sessões do Office: cada skill que eles listam custa contexto em todo agente.
 *  impeccable fica ligado (Pedro e Igor o usam no front-end). vercel desligado a pedido do usuário em 2026-12-03.
 *  O ponytail foi removido do projeto em 2026-11-30 (testado: sem economia de tokens). */
export const OFFICE_DISABLED_PLUGINS: string[] = ["vercel@claude-plugins-official"];
export const OFFICE_SETTINGS_FILE = join(homedir(), ".escritorio-virtual", "office-settings.json");
export function writeOfficeSettings() {
  mkdirSync(join(homedir(), ".escritorio-virtual"), { recursive: true });
  writeFileSync(OFFICE_SETTINGS_FILE, JSON.stringify({ enabledPlugins: Object.fromEntries(OFFICE_DISABLED_PLUGINS.map(p => [p, false])) }));
  return OFFICE_SETTINGS_FILE;
}

/** Skills da equipe fora do padrão office-*, citadas pelos agentes. */
export const OFFICE_EXTRA_SKILLS = ["efeito-site"];

/** Copia os playbooks do Office (company/skills/office-* e OFFICE_EXTRA_SKILLS) para ~/.claude/skills, trocando a versão anterior. */
export function syncSkills() {
  if (!existsSync(SKILLS_SRC)) return [];
  const names = readdirSync(SKILLS_SRC).filter(n => n.startsWith("office-") || OFFICE_EXTRA_SKILLS.includes(n));
  for (const n of names) {
    rmSync(join(SKILLS_DEST, n), { recursive: true, force: true });
    cpSync(join(SKILLS_SRC, n), join(SKILLS_DEST, n), { recursive: true });
  }
  return names;
}

/** Tela de configurações: grava o conhecimento de um agente (company/agents/<id>.md) e reinstala no Claude Code. */
export function saveAgent(id: string, text: string) {
  const d = agentDocs().find(x => x.id === id);
  if (!d) return { error: "Agent not found." };
  if (typeof text !== "string" || !/^---\r?\n[\s\S]*?\r?\n---/.test(text)) return { error: "The file must start with the --- header block." };
  writeFileSync(d.file, text);
  syncAgents();
  return { ok: true };
}

export function saveEmpresa(b: { empresa?: string; usuario?: string }) {
  const f = join(COMPANY_DIR, "empresa.json");
  let j: any = {}; try { j = JSON.parse(readFileSync(f, "utf8")); } catch {}
  if (typeof b.empresa === "string") j.empresa = b.empresa.trim().slice(0, 60) || "Office";
  if (typeof b.usuario === "string") j.usuario = b.usuario.trim().slice(0, 60);
  writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
  syncAgents();   // os nomes entram nos textos dos agentes
  return { ok: true };
}
