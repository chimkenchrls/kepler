---
target: landing page mockup (A+B Mix)
total_score: 23
max_score: 36
na_heuristics: 7
p0_count: 0
p1_count: 3
target_identity: "file:/mnt/myfiles/heavy-data/kepler/docs/superpowers/specs/2026-12-06-landing-page-mockup.html"
target_fingerprint: "sha256:d7f0c2351cfc1db1e45baebf1dea8b1d9b1568900d49b35e09bee40b9956b126"
target_path: /mnt/myfiles/heavy-data/kepler/docs/superpowers/specs/2026-12-06-landing-page-mockup.html
timestamp: 2026-12-06T16-06-52Z
slug: specs-2026-12-06-landing-page-mockup-html-f8dc5606
---
# Critique: landing page mockup, "A+B Mix" (#instrument)

## Design Health Score
| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Sliders, Orbi dots, Play/Pause respond; after Download, no hint of what happens next |
| 2 | Match System / Real World | 3 | Taglish and payday land; "APK", capitalised "Spending Accounts", "this phone" don't |
| 3 | User Control and Freedom | 3 | Orbi only goes forward; no slider reset; Download leaves for GitHub |
| 4 | Consistency and Standards | 3 | Faithful to app; "Play Store · coming soon" looks like a button and does nothing |
| 5 | Error Prevention | 2 | Same APK button for iPhone/desktop; GitHub Releases invites "Source code (zip)" |
| 6 | Recognition Rather Than Recall | 3 | Finale asks you to recall a planet that was off-screen on phones |
| 7 | Flexibility and Efficiency | n/a | Single-path marketing page |
| 8 | Aesthetic and Minimalist Design | 3 | Restrained; ₱320 shown 5x before the first slider, same Orbi example twice on mobile |
| 9 | Error Recovery | 2 | Nothing prepares for Chrome's harmful-file warning or blocked installs |
| 10 | Help and Documentation | 1 | For an APK the install guide is the help: one sentence only |
| **Total** | | **23/36** | **Acceptable (64%)** |

## Design Specificity Verdict
Authored for Kepler: real Taglish samples, GCash slip, the app's floor rule, Orbi's faces, the second law as a money idea. Most template-like parts: the 7-tile bento and repeated label + h2 heads. Detector: 42 CLI findings across all three directions; in #instrument mostly brief-intended (−0.05em tracking, mono uppercase labels, Geist, grain, kicker labels, phone-replica radii/tiny text). Real: `transition: width` on bars (.track i), 4 nested `.ent` cards inside tiles; ÷/= at 3.9-4.1:1 pass as large text.

## Priority Issues
1. [P1] Download moment weak: links to GitHub Releases page; no size, no install steps, no warning prep, open-source trust buried in footer, no desktop/iPhone path. Fix: direct /releases/latest/download/kepler.apk, "v1.0.0 · size · Android 8+", 3-step "How to install" disclosure naming the Chrome warning and updates, "Open source" in the download block, QR on desktop, "Android only for now" on iOS. ($impeccable clarify, harden)
2. [P1] Privacy overclaims: h2 + row 1 say everything stays on the phone; the app says "except what Orbi needs". Orbi's status for APK installs (Play Integrity) unstated. Fix: "Everything stays on your phone, except what Orbi needs to answer you."; "your phone" not "this phone"; one-line Orbi/APK caveat. ($impeccable clarify)
3. [P1] Orbit payoff broken on phones: sky 640px wide on a 360 screen; sun cropped at x=−28; planet off-screen for 0-5% and 70-100% of scroll (hero, bento, Why Kepler, footer). Desktop: dim sun behind hero ₱320 and footer text; two suns beside the law diagram. Fix: fit the whole ellipse below ~700px or re-phase the lap so the planet is on-screen at Why Kepler; keep the sun out of the text column; fade the sky while the law diagram is visible. ($impeccable adapt, layout)
4. [P2] Sliders card: "₱20,000" overflows "Left today" at 960-1000px; sum result and "Left today" are equal-sized twins; default Tomorrow ₱342 > today unexplained; two aria-live regions + outputs = double announcements; sliders lack aria-valuetext; bars animate width. Fix: container-unit size, one big answer, default spent ~₱120, one live region, aria-valuetext, scaleX bars. ($impeccable layout, harden, optimize)
5. [P2] Mobile length and repetition: 9,339px at 360; inline chat phone and Type tile show the same example back to back; 7-tile bento (~1,500px); nested cards. Fix: drop or vary the duplicate, bento to 4 tiles + "Also: app lock, hide balances, CSV export". ($impeccable distill)

## Persona Red Flags
- Jordan: h1 doesn't say what the app does; "APK", "Spending Accounts" jargon; twin ₱320 answers; "TAP ORBI" cue is an 11px label.
- Riley: inert Play Store pill; ₱20,000 overflow; phone Accounts total stays ₱4,800 while hero says ₱20,000; Orbi can't go back; hard-coded 1.0.0 and mockup footer line.
- Casey: ~12 screens; only persistent Download is top-right (thumb-hostile); render-blocking Google Fonts reflows the 168px number; law rAF loop runs off-screen.
- Filipino student, wary of APKs: no file size on prepaid data; GitHub "Source code (zip)" decoy; no warning prep; open source buried; privacy heading contradicted; no word on updates.

## Minor Observations
- Parallax barely present (only the mobile inline phone); the scroll orbit is the real depth. Commit or cut from the spec.
- Sticky phone mapping: Where it went duplicates the bento tile; Accounts beside Why Kepler.
- Phone screens end 90-300px early with no tab bar.
- Law slider has no visible label.
- Contrast passes: muted on surface ~7.3:1, red ~6.5:1.

## Questions to Consider
1. If ₱320 is the product, why is it fourth in the hero, below the button?
2. For an APK the hard sell is trust: what if a third of the page were about installing safely?
3. Who is the background orbit for, the student on a 360px phone or the desktop portfolio reviewer?
