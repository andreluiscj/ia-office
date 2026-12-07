# From a lead to a demo site

Method the user approved after the Office built several real local-business sites with it.

## 1. Pick the lead

- Lead sheets come from the site's "Busca Leads" tool (website only, not in the MCP) or from the user's folder. Typical columns: status, category, address, phone, site, Instagram, rating, reviews.
- "No website" in a sheet is not proof: search the name first. A business with its own good site is not a lead.
- Good lead: active Instagram with real photos, many reviews, a service that is expensive, researched and needs trust. Different fronts when several sites are asked.

## 2. Research (read-only: never follow, like, message or log in)

| Source | What it gives |
| --- | --- |
| Instagram profile and link-in-bio | services, claims, tone, logo, about a dozen public photos |
| Google search and Maps listing | address, phone, hours, rating, existing site |
| Maps photo gallery | facade, interior, team at work; often the best material (needs a browser that renders the gallery) |
| Delivery menu (iFood, MenuDino and similar) | product list, prices, studio photos |
| Facade and signs | registration numbers (for example CRO), responsible professional |

- Save facts to `referencias/dados.md` with the date and source of each; mark summaries from search engines "to confirm". This file is the only source of facts for the build. Photos go to `referencias/<source>/` and stay out of git.
- Look at every photo (a contact sheet) before choosing. A profile picture is tiny: if the hero depends on it, say so and ask for the original.
- Do not guess who is who in a photo. Unnamed people stay unnamed.
- Business photos are for a local demo the user asked for. Publishing, contacting the business and image rights are the user's decisions.

## 3. Project and brief

One folder per business, `git init`, `.gitignore` with `referencias/`, `.biblioteca/`, `node_modules/`, `dist/`. `PEDIDO.md` states: the library item and what was authorized, where the facts and photos are, what each demo block becomes for this business, niche rules, limits (no publishing, no paid call, no commit), time ceiling, local port.

## 4. Regulated niches

Dentistry: no price, promotion, payment terms, patient testimonial, rating or before-and-after; show the clinic's and responsible dentist's CRO and registration. Other regulated niches (health, vet, law, accounting): check the council's advertising rules and leave unknown registrations off the page, listed in the report as required before publishing.

## 5. Run and deliver

- On a Pro plan one site build uses roughly 15 to 20% of the 5-hour limit: build one site at a time, check usage first, never use extra usage. A paused run is resumed (`--resume`), not restarted.
- Keep to the needed agents: designer and developer; the Lead checks. Time ceiling about 35 minutes a site.
- Deliver each site as soon as it is ready: local address, command to serve it, one screenshot, which facts are missing, what must be confirmed with the business, what was not verified, copies spent.
- A headless run only shows on the Office screen when `CLAUDE_OFFICE=1` is set; pass `OFFICE_VAULT` too or the vault is refused. Stopping a background run on Windows can leave the `claude` process and waiting scripts alive: check and stop the process tree.
