---
name: office-profitize
description: How the Office uses the user's ProfitizeBuild subscription (MCP server "profitize") - tested prompts for landing pages, sections, components, motion, design systems, skills and a site audit. Use at the start of any website, landing page, section, redesign, design system, SEO or site audit request, before designing or writing UI from scratch.
---

# ProfitizeBuild: library first

The user pays for ProfitizeBuild (lifetime plan). Starting from a tested library item costs far less time and tokens than inventing a page. Search it before designing from scratch.

## Tools (`mcp__profitize__*`)

| Tool | Cost | Use |
| --- | --- | --- |
| `minha_conta` | free | plan, copies left, items already owned |
| `buscar_biblioteca` | free | `tipo`: todos, landing_page, componente, secao, motion, skill, design_system; filters `consulta`, `segmento`, `tom` |
| `ver_item`, `ver_previa` | free | description, sections, stack, package, cost, preview image |
| `abrir_meu_item` | free | an item already owned: whole, or `secoes`, with `modo` so_o_layout or estilo_da_template |
| `pegar_design_system`, `baixar_skill` | free on this plan | DESIGN.md of a style; a skill with install steps |
| `analisar_site` | free on this plan | audit of speed, mobile, SEO, Pixel and privacy, each point with a fix prompt |
| `pegar_prompt`, `pegar_secoes` | **1 weekly copy** (30 a week) | full prompt or chosen sections of a new item |

## Spending a copy

- Only the Lead calls `pegar_prompt` or `pegar_secoes` with `confirmar: true`, and only after the user said yes in this session to that item and its cost. A subagent never does: it returns the slug and the cost to the Lead.
- Never take an item just to compare. Compare with `ver_item` and `ver_previa`.
- Check `minha_conta` first: an owned item opens free with `abrir_meu_item`.
- Unattended run: do not spend. List the best options in the plan and build with free material.
- Installing a downloaded skill changes the user's setup: ask first.

## Choosing

1. List landing pages without a `consulta` and weigh style, tone and structure first. The demo's niche is only its clothes.
2. Show the user 2 or 3 options, each with its site link, how the demo effect becomes this business, and what the swap needs (images, video, 3D model).
3. When only part is needed, take sections (`secoes`) instead of the whole page. Keep the project's colors and fonts with `so_o_layout`.

## Building

- Ask once, in one message, for the business facts the sections use. Never invent price, rating, testimonial, phone, address or licence number: leave `[preencher]`, never in a headline.
- Change one thing at a time and check it in the browser.
- The user's standing preferences and an approved reference win over any library or skill rule. Example: if a skill demands a `prefers-reduced-motion` fallback and the preferences say animations are the same for everyone, follow the preference and note it in the report.
- License: use in the user's and clients' projects. Never resell, publish or commit the prompt text.

## Design direction

If the `direcao-de-arte` skill is installed, call it for any public page without an approved reference (draw a direction from the subject, build, inspect at 1440/768/390, critique). With a library item or an approved reference, use only its checks (`scripts/lint.mjs`, `scripts/inspect.mjs`) and critique rubric. It does not apply the standing preferences by itself.

## From the courses (client sites)

- Pick one niche; sites sell where the service is expensive, researched and needs trust (dentistry, physiotherapy, aesthetics, accounting, language schools).
- Regulated niches: dentistry shows no price, promotion or payment terms, and shows the clinic's and dentist's CRO registration. Check the niche's advertising rules.
- Contact: WhatsApp link with a ready message; forms through Web3Forms with the user's own key.
- Client demo: real photos of that business, never an invented face, kept out of search engines. Publishing, messaging a client, buying a domain and accepting terms are the user's actions or need the user's yes.
- Before delivery: title, description, sitemap, robots, share image, `analisar_site`, privacy page when there is a form or analytics.
- Lead lists come from the site's "Busca Leads" tool (website only, not in the MCP): ask the user to export the CSV.
