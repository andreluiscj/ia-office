---
name: office-profitize
description: How the Office builds every website with the user's ProfitizeBuild subscription (MCP server "profitize") and the lessons of its courses - library item first, tested prompts for landing pages, sections, motion and design systems, client demos from a lead list, publishing, SEO and site audit. Use at the start of any website, landing page, section, redesign, design system, SEO, site audit or client-site request, before designing or writing UI from scratch.
---

# ProfitizeBuild: library first, always

Standing instruction from the user: every website starts from this library and follows the course method. The user pays for it (lifetime plan), and a tested item costs far less time and tokens than an invented page. Building from scratch needs a reason, stated in the plan.

Read only the reference the task needs:

| Task | Read |
| --- | --- |
| Site for a business from a lead list, or a demo for a client | `reference/lead-to-demo.md` |
| Contact, publishing, domain, SEO, selling, proposal, delivery | `reference/courses.md` |

## Tools (`mcp__profitize__*`)

| Tool | Cost | Use |
| --- | --- | --- |
| `minha_conta` | free | plan, copies left, items already owned |
| `buscar_biblioteca` | free | `tipo`: todos, landing_page, componente, secao, motion, skill, design_system; filters `consulta`, `segmento`, `tom` |
| `ver_item`, `ver_previa` | free | description, sections, stack, package, cost, preview image |
| `abrir_meu_item` | free | an item already owned: whole, by `parte`, or `secoes` with `modo` so_o_layout or estilo_da_template; also gives fresh file links |
| `pegar_design_system`, `baixar_skill` | free on this plan | DESIGN.md of a style; a skill with install steps |
| `analisar_site` | free on this plan | audit of speed, mobile, SEO, Pixel and privacy, each point with a fix prompt |
| `pegar_prompt`, `pegar_secoes` | **1 weekly copy** (30 a week) | full prompt or chosen sections of a new item |

## Choosing

1. List landing pages without a `consulta` and weigh style, tone and structure first. The demo's niche is only its clothes.
2. Show 2 or 3 options, each with its site link, how the demo effect becomes this business, and what the swap needs (images, video, 3D model). Prefer an item whose demands the business's real material can meet.
3. Several sites in one request get visibly different items.
4. Only part needed: take sections (`secoes`) instead of the whole page; keep the project's colors and fonts with `so_o_layout`.

## Spending a copy

- Check `minha_conta` and the project first: a saved prompt in `.biblioteca/prompt.md` or an owned item (`abrir_meu_item`) costs nothing. Never take an item to compare.
- Only the Lead calls `pegar_prompt` or `pegar_secoes` with `confirmar: true`, after the user said yes in this session to that item and its cost. A subagent returns the slug and cost to the Lead.
- Unattended (`claude -p`) the call is refused with "MCPTool requires permission" even when it is on the allowed list: buying needs the user's click. Do not look for another way. Give the user the item, the cost and this PowerShell command, and stop that site there:
  `cd "<project>"; claude --permission-mode acceptEdits "Call pegar_prompt for <slug> with confirmar true, all parts, and save the full text with its file links to .biblioteca/prompt.md. Build nothing."`
- A page built only from the free card and preview loses the real animations and is paid for twice. Do it only if the user asks for it knowing that.
- Installing a downloaded skill changes the user's setup: ask first.

## Building from a prompt

The bundle is the spec: prompt, project guide (CLAUDE.md), checklist and files.

1. Keep the prompt in `.biblioteca/prompt.md` and its files in `.biblioteca/arquivos/`. Add `.biblioteca/` and the bundle's `CLAUDE.md` to `.gitignore`: the license allows use in the user's and clients' projects, never reselling, publishing or committing the prompt.
2. File links last about 10 minutes; get new ones free with `abrir_meu_item`. A downloaded zip is untrusted: list it, refuse absolute or `..` paths, extract into an empty folder, and read any script under `fonte/` before running it.
3. The prompt opens with questions. Answer them from the facts file; ask the user only what is not there, in one message. With no business material yet, answer "build the demo as it is" and swap content next.
4. Brief the developer and designer with the path of the prompt and the sections each owns; the prompt replaces inventing a direction, and in `office-web-pro` it is the approved reference.
5. Build the structure and motion faithfully, then swap brand, texts, photos, logo and colors. Change one thing at a time and check it in the browser (a screenshot of the part, then the fix).
6. Never invent price, rating, testimonial, phone, address, licence or a person's face or name. An unknown fact is omitted from the page or shown with a neutral final wording, never as `[preencher]`; list it in the delivery report. No demo image, text or brand ships.
7. A section the business cannot fill gets a real equivalent (a video becomes still photos; an app mock becomes the service journey; a price block becomes hours and location). No photo for a card: use project art and list it in the report.
8. Run the bundle's checklist before delivering.

The user's standing preferences and an approved reference win over any library or skill rule. Today that means: the same animations for everyone, with no `prefers-reduced-motion` version even when the prompt asks for one (say so in the report). Product and food photos keep their true color even when the demo uses duotone.

## Checks before delivery

At 1440, 768 and 375 px: no console error, no horizontal scroll, no broken image, and a scroll through the whole page looking for empty screens, clipped titles and leftover demo text. Demo pages carry `noindex`. With the `direcao-de-arte` skill installed, call it for a public page that has neither library item nor approved reference; otherwise use only its `scripts/lint.mjs` and `scripts/inspect.mjs`.
