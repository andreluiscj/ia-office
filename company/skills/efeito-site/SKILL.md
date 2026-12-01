---
name: efeito-site
description: Pedro's catalog of ten signature website effects ("efeito site"), taken from a creator reel the user asked us to learn from. Makes Pedro ask the user which effect they want, shows the reference frame for each option, then specifies and builds the chosen one so the result looks like the video. Use when the user asks for an effect, "efeito", "efeito site", a wow/interactive/animated hero or section, or says "like the video"; also when office-web-pro reaches its one-authored-animation phase and the user has not chosen an effect.
---

# Efeito site (effect catalog)

Source: the reel the user sent (10 effects, each shown on a real-looking site). The reference frame of every effect is in `reference/` next to this file. They are internal look references: match the *look and behavior*, never copy their logos, brand names, copy or photos.

## 1. Ask first (mandatory, never pick for the user)

Before any design or code, show the options and ask one question. Pedro runs without a direct chat in some sessions, so the **question goes to the Lead (or straight to the user when Pedro talks to them)** in this exact shape and the work waits for the answer:

```
Which effect do you want? (reference frame in company/skills/efeito-site/reference/)
 1 Particles        photo made of ~90k points; the cursor scatters and reforms them
 2 Blueprint reveal cursor erases the blueprint and shows the finished house
 3 Gravity page     one click: the whole page falls, elements are thrown around
 4 Exploded view    scroll: the product comes apart, then snaps back together
 5 Jelly scroll     scroll fast: cards skew like jelly; stop: they settle
 6 Road page        the page lies on the ground; scroll to drive over it to sunset
 7 Flavor spin      one scroll spins the product, swaps the label, recolors the page
 8 Photo tunnel     fly through your photos, accelerating to light speed
 9 Photo spiral     photos form a giant spiral that turns as you drag
10 Letter portal   the whole site lives inside a letter; scroll to go inside
My recommendation: <one, with the reason, based on the product>
```

Rules: one question, numbered, with a recommendation based on the product and the brief (see the fit column below). The user may pick one, two to compare, or say "none". Unattended run and no answer: pick the recommended one, mark it `Assumed` in the handoff, never build more than one. Only **one** effect per page (consistent with `office-design` ambient-effect rule and `office-web-pro` "one authored animation").

## 2. Catalog: look, how to build, when it fits

Stack default: Three.js or plain Canvas/WebGL for 1, 4, 7, 8, 9; CSS 3D transforms + GSAP ScrollTrigger (or CSS scroll timelines) for 5, 6, 10; Matter.js (or hand-rolled physics) for 3; CSS mask or canvas mask for 2. Libraries only when the plan approves an animated/3D site (Pedro's limit).

| # | Effect | What the viewer sees (match the frame) | Build recipe | Fits | Avoid when |
| --- | --- | --- | --- | --- | --- |
| 1 | Particles | A portrait or product photo drawn as ~90k tiny points on a tinted background; the cursor opens a dark hole that pushes points away, they spring back | Sample the image into a position+color buffer, draw as `THREE.Points` or 2D canvas with a spring per point (GPU shader for 90k); cursor = repulsion radius | portfolios, studios, people, brands with one strong photo | no strong photo; low-end mobile (cut to 20k, no hover) |
| 2 | Blueprint reveal | Blue line-art/blueprint of a building; moving the cursor erases it in an organic blob and shows the real photo beneath | Two stacked layers (line art on top, photo below), a soft canvas mask that follows the cursor with trail and falloff | architecture, real estate, renovation, before/after products | no real "before/after" pair of images |
| 3 | Gravity page | A playful editorial page (cream background, big loose letters, fruit cards, pills); one click and everything falls and tumbles | Physics engine, each element a rigid body in a bounded box, mouse drag/throw, reset button | food, kids, playful brands, agencies | serious/financial/legal sites, accessibility-critical flows |
| 4 | Exploded view | Dark page, a watch (or product) separated into layers in a row with thin labels; scroll assembles/disassembles | Layered cut-outs or a 3D model; scroll progress drives each part's offset along one axis; labels fade in per part | hardware, watches, gadgets, anything with parts | the product has no real parts or no layered asset |
| 5 | Jelly scroll | Two-column photo cards; scrolling fast skews and bends them, stopping settles them | Scroll velocity drives `skewY` and slight scale per card with a spring ease back to 0 | travel, galleries, catalogs, magazines | long-reading text pages |
| 6 | Road page | Sunset desert; the content page is laid flat like a road, scrolling drives toward the horizon, headlines in giant type on the asphalt | Perspective container with `rotateX`, content translates on Z with scroll; sky/sun/mountains as a fixed layer that shifts on scroll | travel, events, racing, narrative/storytelling pages | dense content, forms |
| 7 | Flavor spin | Saturated solid background, a huge word behind a 3D bottle; one scroll turn spins it, changes the label and the whole page palette | 3D model or sprite turntable; scroll step snaps to next variant; CSS variables swap palette with a transition | food and drink, products with variants (flavors, colors) | single-variant products |
| 8 | Photo tunnel | Photos arranged in a ring tunnel, radial blur, speed lines; scroll accelerates toward the vanishing point; caption bottom-left, year bottom-right | Photo planes placed on a cylinder, camera moves on Z with scroll velocity; radial blur only while fast | photo memories, recaps ("your year"), portfolios, music | fewer than ~20 photos |
| 9 | Photo spiral | Pastel page; photos on a giant helix around a centered serif title; dragging rotates it | Photo planes on a helix in Three.js or CSS 3D; pointer drag adds angular velocity with inertia | galleries, travel diaries, weddings, collections | few photos, text-heavy pages |
| 10 | Letter portal | Landscape photo with a huge bold headline; scrolling zooms into a letter and the site continues inside it | Mask (`clip-path` or SVG mask) of one glyph over the next section; scroll scales the mask until it fills the viewport, next section revealed through it | brand sites with a strong wordmark, travel, editorial | very long wordmarks, no strong typography |

## 3. After the user chooses (Pedro's steps)

1. Record the choice in `.empresa/design.md` (`Effect: <n> <name>`, reason, who chose) and in `.empresa/web-method.md`.
2. Open `reference/<n>-<name>.jpg` and **look at it**; write a 5-line brief: what moves, what triggers it, what stays static, the palette and type of the frame, the real content that replaces the sample (product photos, copy).
3. Content comes from the project. Missing images the effect needs (portrait, building, bottle, 20+ photos): follow `office-design` image pipeline; never use the reel's own images.
4. Build following the recipe, in Pedro's files only (`src/design/**` or the hero/section the brief assigns); Igor wires routing and data. Heavy libraries loaded lazily, after first paint.
5. Quality gates for every effect:
   - `prefers-reduced-motion`: a static, still-beautiful frame; no content only reachable through the effect.
   - Touch and keyboard: a plain scroll or button path for effects that depend on hover, click or drag.
   - 60 fps target on a mid phone, otherwise cut particle/photo counts; pause off-screen; `devicePixelRatio` capped at 2.
   - Text stays real HTML (selectable, contrast AA), never baked into the canvas.
   - One effect per page; the rest of the page stays calm so the effect reads.
6. Verify with `scripts/shot-url.cjs` screenshots at the effect's key moments (start, mid, end) at desktop and mobile; compare against the reference frame for look (palette, scale, composition). Report which differences are deliberate.

## 4. Handoff line

`EFFECT: <n> <name> | chosen by: user | assumed | reference: <file> | files: <paths> | reduced-motion: ok | perf: <fps/notes>`
