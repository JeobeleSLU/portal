# Login Page Redesign — Stitch Design System Implementation

## Source of truth

Implemented 1:1 from the Stitch project **"Student Portal Design System"**
(`projects/16607542364792335463`):

| Screen | ID | Size |
| --- | --- | --- |
| Student Portal Login | `d179df821a4d4c2896ca3e31c9dce9d8` | 2560 × 2048 (desktop) |
| Student Sign-In (Mobile) | `6bfd9e58a714499bb18a579fb5a669e1` | 780 × 2146 (mobile) |

Reference exports are saved locally in `/reference/` (gitignored):
- `stitch-login-desktop.html` / `.jpg`
- `stitch-login-mobile.html` / `.jpg`
- `stitch-design-system.md` (design tokens + DESIGN.md)

## Files changed

| File | Change |
| --- | --- |
| `src/app/(auth)/login/page.tsx` | Full rewrite to the Stitch layout |
| `src/app/globals.css` | **Bug fix** — token ordering + `hsl()` wrapping (see below) |
| `src/app/layout.tsx` | Registered Hanken Grotesk + JetBrains Mono font variables |
| `public/slu-logo-wordmark.png` | Official SLU wordmark (crest + gold SLU + "portal") |
| `src/app/icon.png` | Favicon derived from the crest (served at `/icon.png`) |

### Brand assets

The Stitch desktop mock referenced its logo from a private
`lh3.googleusercontent.com/aida/...` URL that returns a Google sign-in
wall instead of an image, so it could not be hot-linked. The equivalent
**public** asset (`aida-public/...`) was downloaded once and committed at
`public/slu-logo-wordmark.png` (473×196, transparency preserved), then
rendered through `next/image` so it is served as an optimized WebP
(~11 KB at 640w) with explicit `width`/`height` to prevent layout shift.

> The mobile mock's second image is a campus photograph used as a
> decorative header — **not** a logo — so it was deliberately not used.

The favicon was cropped from the crest region of the wordmark
(columns 14–127) and centred in a 128×128 transparent canvas.

## Login page structure

Matches the Stitch screen top-to-bottom:

1. **Top app bar** — SLU mark + "Student Information System" wordmark left,
   "Systems Operational" pill + "Help Desk" right.
2. **Auth card** (`max-w-[480px]`, `rounded-xl`, `shadow-card`, `ring-1`)
   - Institutional seal block + `OFFICIAL GATEWAY` eyebrow
   - `h1` — "Saint Louis University Student Portal"
   - Term pill — "AY 2024–2025 • Term 2 Authentication"
   - Compliance banner — "Official Student Access Only" + IT Security notice
   - Student ID field — `YYYY-XXXXX`, `IdCard` icon, mono/tabular numerals,
     auto-formatting, inline valid/invalid affordance
   - Password field — `Lock` icon, show/hide toggle
   - "Remember ID on this workstation" checkbox
   - "Sign In to Portal →" CTA with loading spinner state
   - "256-Bit SSL Encrypted Session • TLS 1.3 Certified" badge
3. **Support nav** — First-time activation · Registrar Help Desk · SIS Status
4. **IT Policy § 14-B advisory** (mono, muted)
5. **Demo notice** pill
6. **Footer** — copyright, Privacy Policy, Security & Acceptable Use, `v4.18.2-prod`

**No third-party SSO.** The previous Google/GitHub buttons, the
"or continue with" divider and the "Contact registrar" link were removed —
the institution only supports student-ID + password authentication.

## Behaviour

- **ID auto-formatting** — digits only, capped at 9, auto-inserts the dash
  (`2022048912` → `2022-04891`). Mirrors the Stitch reference script.
- **Validation** — `/^\d{4}-\d{5}$/`, checked on blur and on submit;
  shows a destructive hint + `aria-invalid` + icon swap.
- **Remember ID** — persisted to `localStorage` under `slu.rememberedId`
  (guarded in try/catch; restores and focuses the password field on return).
- **Password toggle** — `aria-label` / `aria-pressed` update with state.
- **Submit** — blocks invalid IDs client-side; maps `401` → invalid credentials,
  `502` → legacy portal unreachable; redirects to `?redirect=` (default `/dashboard`).
- **Responsive** — single column on mobile, verified at 390 px and 1280 px.

## Critical bug fixed in `globals.css`

`bg-*` / `text-*` utilities were emitting invalid CSS across **every page**
of the app, rendering buttons and inputs transparent.

Three compounding causes:

1. `@theme inline` was declared **before** `:root`, so the palette custom
   properties it referenced (`--primary`, `--card`, …) did not yet exist
   when Tailwind processed the block. Tailwind produced **no** `--color-*`
   theme variables at all.
2. Even once resolved, `@theme inline` inlines the raw value — so utilities
   emitted `background-color: var(--secondary)` where `--secondary` is a bare
   HSL triple (`225 30% 96%`), which is not a valid color.
3. `.dark` was declared after the theme block, so dark mode never applied.

Fix applied:
- Moved `:root` and `.dark` **above** `@theme inline`.
- Wrapped every token in `hsl()`: `--color-primary: hsl(var(--primary))`.
- Added a comment block documenting the required ordering.

Verified in-browser after the fix: submit button `rgb(22, 29, 105)` on
`rgb(255, 255, 255)` text, inputs `rgb(242, 243, 248)`.

## Verification performed

- `tsc --noEmit` — **no errors** project-wide.
- `next build` — **succeeds**; all routes prerender (12/12).
- Production server (`next start`) — `GET /login 200`, logo served as an
  optimized WebP, `/icon.png` served as `image/png`.
- Desktop screenshot at 1280 × 900 and mobile at 390 × 844 — both match
  the Stitch references, with the real SLU crest rendering in the app bar.
- Interaction checks: auto-format produced `2022-04891`; invalid input `123`
  set `aria-invalid="true"` and swapped the hint to the destructive message;
  password toggle flipped `type` to `text` with `aria-pressed="true"`.
- Logo verified in-browser: `img.complete === true`, intrinsic 473 × 196,
  rendered 97 × 40 with `object-fit: contain` — i.e. the design's
  `h-10 w-auto object-contain`.

## Resolved: curriculum page build failure

`src/app/(portal)/curriculum/page.tsx` previously broke `next build`. The
root cause was not a missing brace but a **second file pasted inside the
first** — a duplicate `"use client"`, duplicate `import React`, and a
second `CurriculumPage` declaration starting at line 140, which had
overwritten the accordion body.

Fixed by removing the duplicated block and implementing the missing
panels → terms → courses accordion (with per-panel unit progress bars,
`aria-expanded` toggles, and design-token classes replacing the old
`text-gray-*`/`bg-red-*` palette). The build now passes.

