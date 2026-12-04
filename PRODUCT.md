# Product

<!-- impeccable:product-schema 1 -->

Short on purpose. `docs/vision.md` and the specs in `docs/superpowers/specs/` are the source of truth; this file only points impeccable at them.

## Platform

android

## Users

One person in the Philippines today (the builder), spending with cash, GCash, Maya and bank accounts. Built so it can grow to more users later: login, sync and other devices are planned (see `docs/vision.md`), not built.

The usage scene: logging a peso amount in seconds, often cash, often on the go (jeep fare, ulam, load), and checking "how much can I spend today?" several times a day.

## Product Purpose

A monthly budget tracker whose main answer is the daily number: money in counted Accounts divided by days until the next allowance or salary. Success is logging being fast enough that nothing goes untracked, and the daily number being trusted.

## Positioning

The daily number, not the monthly report, leads. Cash-first habits (Untracked category for wallet differences, a pinned tap-to-log notification) and later Taglish AI logging (Gemini, backend only) set it apart from generic budget apps.

## Capabilities and Constraints

- React Native + Expo SDK 58, tested in Expo Go on Android. Only Expo Go libraries.
- ₱ only. No login yet. Gemini is never called from the app.
- Quick log stays at 4 taps for ₱40 Transport.
- It is also a portfolio piece: craft and the DevOps behind it are on show.

## Product Principles

1. The daily number first; everything else supports it.
2. Logging speed beats features.
3. Keep features minimal: polish what exists before adding.
4. Plain language a non-accountant reads at a glance.

## Accessibility & Inclusion

Grey text at least 4.5:1 in both looks. Every control has an accessibility label. Respect the phone's Remove animations setting.
