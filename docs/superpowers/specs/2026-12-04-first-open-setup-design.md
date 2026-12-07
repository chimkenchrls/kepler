# First-open setup

Decided with the user on 2026-12-03/04. Payday mode is planned separately, after this.

## Why

A fresh install starts with a Cash Account at ₱0, "allowance" picked, and no date for the last allowance. So a new user's today's number is ₱0 and the bell already has an alert. A few questions on first open fix that before they look around.

## Goals

- Shown **once**, on a fresh install only: no Entries yet and the setup never finished or skipped. An existing user never sees it, and neither does a Restore of a Backup that has Entries.
- Three steps, one per screen, each with **Skip** (the bell's alerts and More cover anything skipped):
  1. **Student or working?** `Student` sets `allowance` with the Allowance Income Category; `Working` sets `salary` with the Salary Income Category. This is the same as picking it in More → Today's number. Below it: `Already use Kepler? Restore a Backup`, which ends the setup and opens More → Backup.
  2. **When did your last {allowance/salary} come?** The same date picker as More → Today's number.
  3. **How much cash do you have right now?** This becomes the Cash Account's Starting balance.
- After the last step: Home.

## Non-goals

- Payday mode, a Monthly budget, notifications, and other Accounts (GCash, Maya, bank). They stay in More.
- A stored "student"/"working" type. The words only set allowance or salary, which can be changed later in More.
- Pay twice a month (kinsenas). Today's number assumes one month between salaries; settle it when planning payday mode.

## Design

- **Done flag:** a `setup_done` setting. It's written on finishing the last step, on Skip at the last step, and on the Restore link. Leaving with Android back doesn't write it, so the setup shows again on the next open.
- **Gate:** the tabs layout checks once on mount (no `setup_done`, and no Entries) and pushes `/setup` over Home, as a full-screen modal like the Add form. Finishing goes back to Home underneath.
- **Each step saves as it goes**, through the same settings and `updateAccount` the More screens use. Skip leaves that step's value as it was.
- **Step 3** updates the first non-archived Cash Account (the seeded one on a fresh install). If there isn't one, it adds `Cash`.

**2026-12-07:** the setup is now 5 steps: a "How often does your allowance or salary come?" step (`cycle_every`) comes after "Student or working?".

**2026-12-07:** the first step now reads "Allowance or salary?" with tiles `Allowance` and `Salary`; what they save is unchanged.
