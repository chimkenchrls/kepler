# Budget app onboarding and settings: research notes (2026-12-04)

What seven budget apps show on first open (onboarding), and what they put in Settings. The goal is to see which settings are common enough that Kepler should probably have them, and which are rare. Sources are the apps' own help centres, websites and App Store listings. Cashtra's features are already covered in `docs/research/2026-12-02-cashtra.md`; this file only adds what that one didn't cover (onboarding and settings).

**A note on how the sources were read.** The help centres for Money Manager (Realbyte) and Wallet (BudgetBakers) refuse automated page fetches (HTTP 403). For those two apps, the claims come from search-engine excerpts of their official help articles. Each one is marked *(excerpt)* and links to the official article. The App Store listing for Wallet and every other source were read directly.

## Summary

- **Onboarding is short everywhere.** No app found asks more than about three things before you can use it. The usual order: sign in (only apps that sync to a server), pick a currency, add a first account, maybe set a budget. Only YNAB asks questions about your spending ([YNAB getting started][ynab-start]).
- **Sign-up is required only by apps that connect to banks.** Wallet, YNAB and Spendee make you create an account ([Wallet][bb-start], [YNAB trial][ynab-trial], [Spendee][sp-setup]). Cashtra, Money Manager, Monefy and Bluecoins work with no account, keeping data on the phone ([Cashtra site][ca-site], [Money Manager backup][mm-backup], [Monefy FAQ][mo-faq], [Bluecoins privacy][bc-privacy]). Kepler is in the second group.
- **Every app has an app lock with fingerprint or face unlock, and every app has dark mode.** These are the only settings all seven share.
- **Most apps let the budget month start on any day** (5 of 7), for people paid mid-month. Monefy's help says it plainly: "Handy if you're paid mid-month and want budgets to line up with payroll" ([Monefy FAQ][mo-faq]).
- **Data settings are near-universal:** export (6 of 7), import (6 of 7), cloud sync (6 of 7), delete-everything (5 of 7). Apps without a server offer a backup file you save yourself (4 of 7).
- **A daily "did you log today?" reminder is less common than expected** (3 of 7: Money Manager, Wallet, Bluecoins). Kepler's 9 PM reminder is already in that group.
- **"Hide balances" is a small, nice idea** found in 3 apps: YNAB's Hide Amounts, Spendee's shake-to-hide, and Bluecoins' Travel Mode.
- **Rare:** font size inside the app (only Bluecoins claims it; YNAB uses the phone's text size), date format (2), accent colours (2).

## Which app has which setting

Key: **Yes** = an official source says the app has it. **—** = not found in the sources read (the app may still have it). **?** = the sources are unclear. Notes in brackets.

| Setting | Cashtra | Money Manager | Wallet | YNAB | Monefy | Spendee | Bluecoins |
|---|---|---|---|---|---|---|---|
| Account / sign-up required | No | No | Yes | Yes | No | Yes | No |
| Main currency | Yes (auto-detected) | Yes | Per account | Yes | Yes | Yes | Yes |
| Number format (symbol position, decimals) | — | Yes | — | Yes | — | — | Yes |
| Date format | — | — | — | Yes | — | — | Yes |
| Start day of month | — | Yes | Yes | No (calendar month) | Yes (1–31) | Yes | Yes |
| Start day of week | — | Yes | — | — | Yes | — | Yes |
| Dark mode | Yes | Yes (system/dark/light) | Yes (iOS follows phone) | Yes (mobile follows phone) | Yes | Yes (system/light/dark) | Yes (light/dark/AMOLED) |
| Accent / theme colours | Account colours | Yes (6 colours) | — | — | — | Wallet colours | Yes (chart colour strength) |
| Font size inside the app | — | — | — | Phone setting | — | — | ? |
| PIN / passcode lock | Yes | Yes | Yes | Yes (phone passcode) | Yes | Yes | Yes |
| Fingerprint / Face ID | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Lock timeout | — | Yes | — | Fixed 5 min | Yes (30 s default) | — | — |
| Hide balances | — | — | — | Yes | — | Yes (shake) | Yes (Travel Mode) |
| Daily logging reminder | Summaries instead | Yes | Yes | No | ? | — | Yes |
| Bill / due-date reminders | Yes | — | Yes | — | — | Yes | Yes |
| Budget / overspending alerts | Yes (spike alerts) | — | Yes | Yes | — | Yes | — |
| Backup file you save yourself | Yes | Yes | — | — | Yes | — | Yes |
| Cloud sync | Optional iCloud | — | Yes | Yes | Optional Drive/Dropbox | Yes | Optional Drive/Dropbox/OneDrive |
| Export (CSV / Excel) | Yes | Yes | Yes (Premium) | Yes (web only) | ? | Yes | Yes (Premium "report export") |
| Import (CSV / Excel) | Yes | Yes | Yes | — | Yes | Yes (web) | Yes (CSV, QIF) |
| Delete all data | ? | — | Yes | Yes (delete plan) | Yes | Yes (delete account) | Yes |
| In-app language choice | — | — | Yes | — | — | Yes | Yes |

## The apps

- **Cashtra**: iPhone-only, Philippine-made, one-time ₱149. Details in `2026-12-02-cashtra.md`.
- **Money Manager** by Realbyte: iPhone and Android, data stays on the phone ([Money Manager backup][mm-backup], [App Store][mm-as]).
- **Wallet** by BudgetBakers: iPhone, Android and web, bank sync, free with Premium from ₱299 in the Philippine store ([App Store PH][bb-as]).
- **YNAB** ("You Need A Budget"): subscription with a 30- or 34-day trial, account required ([YNAB trial][ynab-trial]).
- **Monefy**: free with Premium, sync through your own Google Drive or Dropbox ([App Store PH][mo-as], [Monefy site][mo-site]).
- **Spendee**: free with Premium/Plus subscriptions, bank sync, account required ([App Store PH][sp-as], [Spendee setup][sp-setup]).
- **Bluecoins**: added as the Philippine-made option. Free with ads, or a one-time Premium purchase, no account, sync through your own cloud drive ([Bluecoins settings][bc-settings], [Bluecoins privacy][bc-privacy]). Its Android package is `com.rammigsoftware.bluecoins` ([Bluecoins data][bc-data]). Its official pages don't say where the developer is based; third-party listings name the developer "Mabuhay Software" in the Philippines (*secondary*, [AppWisp][bc-appwisp]), but Apple lists a different seller, GEOPRO GLOBAL SOLUTIONS INC. Treat "Philippine-made" as likely but not confirmed.

## Onboarding (first open)

What each app shows the first time you open it, in order.

- **Cashtra.** No sign-up ([site][ca-site]). It has onboarding screens: version 2.0.1 notes mention "no need to dig through the onboarding screens", and 2.6.8 says "New users get an up-to-date look at Cash Chat, Shortcuts, Net Worth, and splitting expenses" ([App Store][ca-as]). So the onboarding introduces features rather than asking questions. The currency is picked for you: "Automatic local currency detection based on your region" (v1.1, [App Store][ca-as]). You can also "set up your accounts by chatting" ([App Store][ca-as]).
- **Money Manager.** No official page describes the first-open screens, so the steps are **not verified**. One related warning: on iPhone, changing the main currency later means "all of the previous data will be deleted"; Android can keep the data from version 4.6.0 *(excerpt, [main currency][mm-currency])*. In practice that makes currency a first-day decision.
- **Wallet.** 1) Sign up "using Google, Facebook or Email" (Sign in with Apple on iPhone) *(excerpt, [getting started][bb-start])*. 2) Add accounts, either by linking a bank or manually. A currency is set per account: "You must create a separate account for each currency" *(excerpt, [getting started][bb-start])*. 3) The official "How to start" page then spreads the rest over a month: accounts on the first day, labelling transactions in the first week, budgets in the first month ([how to start][bb-how]).
- **YNAB.** Account sign-up with a trial ([trial][ynab-trial]). Creating a plan asks for a name and lets you adjust "Currency, Number Format, Currency Placement, Date Format" ([creating a plan][ynab-plan]). On the web, "After you answer a few questions about what you spend money on, YNAB will create categories and targets for you"; then you add accounts and assign your money to categories. On iPhone and Android the order is accounts first, then targets ([getting started][ynab-start]). Savings accounts and targets can be added later; the help doesn't call any step skippable ([getting started][ynab-start]).
- **Monefy.** No account; sync is optional and uses "the account you want to use" on Google Drive or Dropbox ([FAQ][mo-faq]). The first-open screens are **not documented**.
- **Spendee.** 1) Tap **Get Started**; the app "may ask a few short setup questions" (not listed). 2) Choose Apple, Google, Facebook or email sign-up. 3) It may ask which bank you use: connect now or track manually. That manual choice is the only skippable step described ([set up account][sp-setup]).
- **Bluecoins.** The guide's "Get started" list: add your first account (bank, cash, credit card…), add a transaction, set a budget ([guide][bc-guide]). It doesn't describe the screens or a currency step.

**Pattern:** server-based apps put sign-up first and bank linking second. On-device apps skip sign-up and get you to your first account or entry quickly. Questions about your life (YNAB) are the exception.

## Appearance

- **Theme.** Money Manager: More > Style, with "system mode, dark mode, and light mode", plus a choice of 6 theme colours *(excerpt, [style][mm-style])*. Spendee: "System, Light Theme and Dark Theme" under More > Appearance ([dark mode][sp-dark]). Bluecoins: light, dark or AMOLED (true black); no "match system" option is mentioned ([appearance][bc-appear]). Monefy: a single "Dark Theme" checkbox under General Settings ([FAQ][mo-faq]). Wallet: a toggle on Android; on iPhone it follows the phone *(excerpt, [dark mode][bb-dark])*. YNAB mobile follows the phone's setting, while the web app has a Dark option under Display Options ([dark mode][ynab-dark]). Cashtra's listing declares dark-mode support but no setting ([App Store][ca-as]).
- **Colours.** Money Manager has 6 theme colours *(excerpt, [style][mm-style])*. Bluecoins has a 5-step "colour intensity" for charts, plus widget options (hide logo, see-through background, lighter text) and a haptics toggle ([appearance][bc-appear]). Cashtra lets you "Customise account and card colours" (v2.6.0.2, [App Store][ca-as]). Spendee has wallet colours ([help index][sp-help]).
- **Font size.** Bluecoins' settings index lists "font size" ([settings][bc-settings]), but its Appearance page doesn't mention it ([appearance][bc-appear]), so this is unclear. YNAB uses the phone's text size (Dynamic Type on iPhone, Font Size on Android) and adds a "Differentiate Without Color" option for colour-blind users ([accessibility][ynab-a11y]).

## App lock and privacy

- **PIN plus fingerprint or face, in all seven.** Money Manager: More > Passcode, with options for "whether to enable/disable the biometrics" and "how often" it asks *(excerpt, [passcode][mm-pass])*. Its App Store listing says you can set "the desired time lapse before the app requests a passcode" ([App Store][mm-as]). Wallet: Settings > Security for PIN and fingerprint/Face ID; a forgotten PIN needs a support ticket *(excerpt, [PIN][bb-pin], [biometrics][bb-bio])*. YNAB uses the phone's own Face ID, Touch ID or passcode, with "a five-minute grace period", and on Android its App Lock also blocks screenshots ([app lock][ynab-lock]). Monefy: a 4-digit PIN, optional biometrics, locks after "30 seconds" in the background (adjustable). Forgetting the PIN means reinstalling, "make sure you have a backup first or your data will be lost" ([FAQ][mo-faq]). Spendee: More > Passcode, then Touch/Face ID ([passcode][sp-pass]). Bluecoins: PIN or fingerprint, plus a password for the backup file ([security][bc-security]); its index also lists "protect widget transactions, and hide app previews" ([settings][bc-settings]). Cashtra: "Face ID & App Lock" ([App Store][ca-as]).
- **Hide balances.** YNAB's Hide Amounts replaces money figures with dots so you can show someone your plan; it stays on until you turn it off ([hide amounts][ynab-hide]). Spendee hides balances when you shake the phone ([help index][sp-help], [passcode][sp-pass]). Bluecoins' Travel Mode lets you "hide all balances in public" ([security][bc-security]).

## Notifications

- **Daily logging reminder.** Money Manager: More > Alarm Setting, a daily reminder to log the day's transactions *(excerpt, [alarm][mm-alarm])*. Bluecoins: "a configurable daily time" ([notifications][bc-notif]). Wallet: a "Smart reminder" in its Notifications Centre, described in a 2017 post, so it may have changed ([what's new][bb-new]). Cashtra sends "midday and evening summaries" instead (see the Cashtra notes). YNAB has no reminder type: its notifications are plan alerts, support replies and YNAB messages ([notifications][ynab-notif]).
- **Bills and due dates.** Wallet: "Planned payments, Debt due dates" ([what's new][bb-new]). Bluecoins: due-bill reminders ([settings][bc-settings]) and credit-card reminders a set number of days before the due day ([notifications][bc-notif]). Spendee has reminders for scheduled payments (v6.0.12 notes, [App Store][sp-as]). Cashtra: "reminders before things are due" ([App Store][ca-as]).
- **Budget alerts.** Wallet: budget alerts, set per budget ([what's new][bb-new]). Spendee: budget progress alerts ([App Store][sp-as]). YNAB alerts you about cash overspending ([notifications][ynab-notif]).
- **Unusual:** Bluecoins can read bank-app notifications and bank SMS and turn them into draft transactions (Android) ([notifications][bc-notif]).

## Currency, number and date formats

- **Main currency.** Money Manager: More > Configuration > Main Currency Setting, where you can also change the "unit position and decimal point" *(excerpt, [main currency][mm-currency])*. YNAB: Currency, Number Format, Currency Placement (including "Don't Display") and Date Format, per plan ([plan settings][ynab-settings]). Monefy: General Settings > Currency, 150+ currencies ([FAQ][mo-faq], [site][mo-site]). Spendee: "Set your main currency", with a currency per wallet that is fixed when the wallet is created ([support][sp-support]). Bluecoins: symbol "before/after the amount", number of decimals, and green/red or neutral colour for negative balances ([currency][bc-currency]).
- **Date format.** Only YNAB ([plan settings][ynab-settings]) and Bluecoins (`MM/dd/yyyy`, `dd/MM/yyyy`, ISO; 12- or 24-hour clock) ([date][bc-date]).

## Start of month and start of week

- **Month start (payday).** Money Manager: More > Configuration > Monthly Start Date, because "the pay date can vary" *(excerpt, [period][mm-period])*. Wallet: a help article called "Setup Initial day of the month" *(excerpt, [initial day][bb-day])*. A user reports that picking the 28th made the app run a month behind (*user report*, [UserVoice][bb-uv]). Monefy: "Select between 1–31. Handy if you're paid mid-month" ([FAQ][mo-faq]). Spendee: "Your month can start on any day, in Overview and in Budgets alike" (v6.0.13, [App Store][sp-as]). Bluecoins' index lists "the start of your month, week, and year" ([settings][bc-settings]), but the Date page doesn't explain the month option ([date][bc-date]). YNAB's help only describes months that begin on the 1st ([month rollover][ynab-month]). No start-of-month setting was found for Cashtra.
- **Week start.** Money Manager: Sunday or Monday since Android 3.1.0 *(excerpt, [3.1 update][mm-31])*. Monefy: "Pick Monday, Sunday or any day" ([FAQ][mo-faq]). Bluecoins: separate week starts for the calendar and for reports, plus a custom quarter start ([date][bc-date]).

## Data

- **Backup file.** Money Manager saves data "within your device only", backs up by email, iTunes or iCloud, and recommends its SQLite file for backup and restore ([backup][mm-backup], [App Store][mm-as], *excerpt*). Monefy: Settings > Data Backup, saved wherever you choose, such as the Files app ([FAQ][mo-faq]). Bluecoins: automatic daily backups to phone storage plus "Backup now", checked against the app version before a restore ([data][bc-data]). Cashtra: backups saved locally or to your iCloud (see the Cashtra notes).
- **Cloud sync.** Optional and kept in your own storage for Cashtra (iCloud), Monefy (Google Drive or Dropbox, an encrypted file in "Apps/Monefy") and Bluecoins (Google Drive, Dropbox or OneDrive, "no Bluecoins server") ([Cashtra site][ca-site], [Monefy FAQ][mo-faq], [Bluecoins settings][bc-settings]). Always on, through the company's server, for Wallet, YNAB and Spendee ([Wallet App Store][bb-as], [Spendee web app][sp-support]). Money Manager instead has a PC Manager that edits data over Wi-Fi ([App Store][mm-as]).
- **Export.** Spendee: CSV or Excel, sent by email ([support][sp-support]). Wallet: PDF, XLS or CSV, Premium only *(excerpt, [export][bb-export])*. YNAB: CSV, web only ([export][ynab-export]). Money Manager's help refers to "exported .xls files" *(excerpt, [backup section][mm-backup-sec])*. Bluecoins lists "report export" under Premium ([settings][bc-settings]). Monefy's FAQ mentions creating "an export file as a safety copy" without naming a format ([FAQ][mo-faq]).
- **Import.** Money Manager: an Excel template saved as `.tsv`, which the help warns is not a full backup *(excerpt, [backup section][mm-backup-sec])*. Bluecoins: CSV and QIF ([data][bc-data]). Spendee: CSV or Excel through the web app ([support][sp-support]). Wallet: file import through the web app *(excerpt, [getting started][bb-start])*. Monefy: "import statements manually" ([site][mo-site]).
- **Delete all data.** Bluecoins: a full reset that needs you to type "I know my data will be lost", or a reset that deletes transactions but keeps accounts and categories ([data][bc-data]). Monefy: "Clear data or Delete database" ([FAQ][mo-faq]). Wallet: "Delete All User Data" on Android and the web, not on iPhone *(excerpt, [delete data][bb-delete])*. YNAB: "Delete Plan" ([plan settings][ynab-settings]). Spendee: delete your account, confirmed by email ([support][sp-support]).

## Account and profile

Only the three server-based apps have profiles: email and password, or Apple/Google/Facebook sign-in ([Wallet][bb-start], [YNAB trial][ynab-trial], [Spendee setup][sp-setup]). Spendee's help has articles for changing your email and resetting your password ([help index][sp-help]). Wallet's help covers changing your email ([search excerpt][bb-settings]). The four on-device apps have no name, email or login; the only "account" is the cloud drive you optionally connect for sync.

## Most common across apps

Counted over the 7 apps. "Yes" cells from the table only; "?" cells are not counted.

| Rank | Setting | Apps (of 7) | Kepler today |
|---|---|---|---|
| 1 | Fingerprint / Face ID unlock | 7 | Not yet |
| 1 | PIN / passcode lock | 7 | Not yet |
| 1 | Dark mode (some follow the phone) | 7 | Dark only |
| 1 | Main currency | 7 (Wallet per account) | PHP only, by design |
| 5 | Export (CSV / Excel) | 6 | Planned |
| 5 | Import (CSV / Excel) | 6 | — |
| 5 | Cloud sync | 6 | Phase 5 |
| 8 | Start day of month (payday) | 5 | Payday mode planned |
| 8 | Delete all data | 5 | — |
| 10 | Bill / due-date reminders | 4 | Planned (Phase 4) |
| 10 | Budget / overspending alerts | 4 | — |
| 10 | Backup file you save yourself | 4 | Has backup/restore |
| 13 | Daily logging reminder | 3 | Has 9 PM reminder |
| 13 | Start day of week | 3 | — |
| 13 | Hide balances | 3 | — |
| 13 | Number format (symbol, decimals) | 3 | — |
| 13 | Lock timeout | 3 | — |
| 13 | In-app language | 3 | — |
| 13 | Sign-up required | 3 (all bank-sync apps) | No login, by design |
| 20 | Date format | 2 | — |
| 20 | Accent / theme colours | 2 (MM, Bluecoins) | — |
| 22 | Font size inside the app | 0 confirmed (Bluecoins unclear) | — |

**Reading the table for Kepler** (my interpretation, not from the sources):

- App lock is the clearest gap: every app has it. `expo-local-authentication` (Expo's fingerprint/face library) is the usual tool; check the SDK 58 docs for what works in Expo Go.
- A start-of-month setting is how most apps handle payday. That supports Kepler's planned payday mode.
- Delete-all-data and a hide-balances toggle are small, local-only features that need no backend.
- Theme choice, date format, number format, language and font size are low priority for a one-person, PHP-only, dark-only app. Kepler can respect the phone's own text size instead of adding a setting, as YNAB does.

## Unknowns

- First-open screens for Money Manager, Monefy and Bluecoins: no official page describes them.
- What Spendee's "few short setup questions" and YNAB's "few questions about what you spend money on" actually are.
- Whether Monefy has reminders (only a user quote on its website mentions them, [site][mo-site]) or CSV export.
- Whether Bluecoins has an in-app font size and how its month-start setting works.
- Whether Wallet's 2017 "Smart reminder" still exists, and whether Wallet has a start-of-week setting.
- Whether Cashtra has a start-of-month setting or a delete-all-data option ("safer account deletion" in v2.6.0.2 is unclear).
- Realbyte and BudgetBakers help pages couldn't be opened directly; their claims rest on search excerpts.
- Bluecoins' developer location (see "The apps").

## Sources

All read 2026-12-04. *(excerpt)* = read through search-engine excerpts because the site refused direct fetches.

- `ca-site`: https://cashtra.vercel.app/ (Cashtra website)
- `ca-as`: https://apps.apple.com/ph/app/cashtra-budget-tracker/id6778774809 (Cashtra, App Store PH, description and version history)
- `mm-as`: https://apps.apple.com/us/app/money-manager-expense-budget/id560481810 (Money Manager, App Store US)
- `mm-backup`: https://help.realbyteapps.com/hc/en-us/articles/360043020434-How-to-backup-and-restore-data *(excerpt)*
- `mm-backup-sec`: https://help.realbyteapps.com/hc/en-us/sections/360007232614-Backup-Restore *(excerpt; Excel import articles in this section)*
- `mm-pass`: https://help.realbyteapps.com/hc/en-us/articles/360043501233-Passcode-guide and https://help.realbyteapps.com/hc/en-us/articles/360046343634-How-to-use-passcode *(excerpt)*
- `mm-period`: https://help.realbyteapps.com/hc/en-us/articles/360046346554-How-to-customize-monthly-weekly-period *(excerpt)*
- `mm-31`: https://help.realbyteapps.com/hc/en-us/articles/360049671554-Android-3-1-x-Update-December-2015 *(excerpt)*
- `mm-style`: https://help.realbyteapps.com/hc/en-us/articles/7318083094169-How-to-set-style and https://help.realbyteapps.com/hc/en-us/articles/7109133027865-How-to-set-style *(excerpt)*
- `mm-alarm`: https://help.realbyteapps.com/hc/en-us/articles/360043499573-How-to-set-up-a-reminding-alarm *(excerpt)*
- `mm-currency`: https://help.realbyteapps.com/hc/en-us/articles/360044732214-How-to-change-the-main-currency and https://help.realbyteapps.com/hc/en-us/articles/360042791674-How-to-change-the-main-currency *(excerpt)*
- `bb-as`: https://apps.apple.com/ph/app/id1032467659 (Wallet, App Store PH)
- `bb-start`: https://support.budgetbakers.com/hc/en-us/articles/7151352625938-Getting-Started-with-Wallet *(excerpt)*
- `bb-how`: https://budgetbakers.com/en/how-to-start/ (Wallet "How to start")
- `bb-new`: https://budgetbakers.com/whats-new-wallet (Wallet "What's new", 2017-02-16 post)
- `bb-dark`: https://support.budgetbakers.com/hc/en-us/articles/7182553865746-Enable-or-Disable-Dark-mode *(excerpt)*
- `bb-bio`: https://support.budgetbakers.com/hc/en-us/articles/7181476227474-Setup-Fingerprint-or-Face-ID-recognition *(excerpt)*
- `bb-pin`: https://support.budgetbakers.com/hc/en-us/articles/14905550660754-Enable-Change-or-Reset-your-PIN *(excerpt)*
- `bb-day`: https://support.budgetbakers.com/hc/en-us/articles/12212663489298-Setup-Initial-day-of-the-month *(excerpt)*
- `bb-export`: https://support.budgetbakers.com/hc/en-us/articles/7151606064018 *(excerpt)*
- `bb-delete`: https://support.budgetbakers.com/hc/en-us/articles/11769522932882 *(excerpt)*
- `bb-settings`: https://support.budgetbakers.com/hc/en-us/sections/6961345548818-User-Settings *(excerpt)*
- `bb-uv`: https://wallet.uservoice.com/forums/195072-general/suggestions/46630117-couple-of-sugguest (user report on Wallet's feedback forum)
- `ynab-start`: https://support.ynab.com/en_us/getting-started-with-ynab-BJBFUjkUGg.md
- `ynab-trial`: https://support.ynab.com/en_us/your-ynab-trial-ry87vWAc.md
- `ynab-plan`: https://support.ynab.com/en_us/creating-a-new-plan-Hyl4uc5Cq.md
- `ynab-settings`: https://support.ynab.com/en_us/how-to-adjust-your-plan-settings-SyFt35cAq.md
- `ynab-notif`: https://support.ynab.com/en_us/managing-notifications-a-guide-HySdCwtCc.md
- `ynab-lock`: https://support.ynab.com/en_us/how-to-enable-and-disable-touch-id-face-id-and-app-lock-SyjrFNtR5.md
- `ynab-hide`: https://support.ynab.com/en_us/hide-amounts-ry0jgLaOJg.md
- `ynab-a11y`: https://support.ynab.com/en_us/accessibility-tools-and-features-an-overview-HkmxC7W1j.md
- `ynab-dark`: https://support.ynab.com/en_us/how-to-enable-dark-mode-rJQOmvYA9.md
- `ynab-export`: https://support.ynab.com/en_us/how-to-export-plan-data-Sy_CouWA9.md
- `ynab-month`: https://support.ynab.com/en_us/when-the-month-rolls-over-a-guide-rkyyd6qC9.md
- `mo-faq`: https://www.monefy.com/help-center (Monefy FAQ section)
- `mo-site`: https://monefy.com/ (Monefy website)
- `mo-as`: https://apps.apple.com/ph/app/monefy-money-tracker/id1212024409 (Monefy, App Store PH)
- `sp-as`: https://apps.apple.com/ph/app/spendee-budget-app-planner/id635861140 (Spendee, App Store PH, version notes)
- `sp-support`: https://www.spendee.com/support (Spendee support page)
- `sp-help`: https://www.spendee.com/help/ (Spendee help index)
- `sp-setup`: https://www.spendee.com/help/set-up-account/
- `sp-dark`: https://www.spendee.com/help/dark-mode/
- `sp-pass`: https://www.spendee.com/help/passcode-face-id/
- `bc-settings`: https://new.bluecoinsapp.com/settings/ (Bluecoins settings index; also at https://www.bluecoinsapp.com/settings/)
- `bc-appear`: https://new.bluecoinsapp.com/settings/appearance/
- `bc-date`: https://new.bluecoinsapp.com/settings/date/
- `bc-currency`: https://new.bluecoinsapp.com/settings/currency/
- `bc-notif`: https://new.bluecoinsapp.com/settings/notifications/
- `bc-security`: https://new.bluecoinsapp.com/settings/password/
- `bc-data`: https://new.bluecoinsapp.com/settings/data/
- `bc-guide`: https://new.bluecoinsapp.com/guide/introduction/
- `bc-privacy`: https://www.bluecoinsapp.com/?p=43 (Bluecoins privacy policy)
- `bc-appwisp`: https://appwisp.com/app/android/com.rammigsoftware.bluecoins (*secondary*, third-party app directory)

[ca-site]: https://cashtra.vercel.app/
[ca-as]: https://apps.apple.com/ph/app/cashtra-budget-tracker/id6778774809
[mm-as]: https://apps.apple.com/us/app/money-manager-expense-budget/id560481810
[mm-backup]: https://help.realbyteapps.com/hc/en-us/articles/360043020434-How-to-backup-and-restore-data
[mm-backup-sec]: https://help.realbyteapps.com/hc/en-us/sections/360007232614-Backup-Restore
[mm-pass]: https://help.realbyteapps.com/hc/en-us/articles/360046343634-How-to-use-passcode
[mm-period]: https://help.realbyteapps.com/hc/en-us/articles/360046346554-How-to-customize-monthly-weekly-period
[mm-31]: https://help.realbyteapps.com/hc/en-us/articles/360049671554-Android-3-1-x-Update-December-2015
[mm-style]: https://help.realbyteapps.com/hc/en-us/articles/7318083094169-How-to-set-style
[mm-alarm]: https://help.realbyteapps.com/hc/en-us/articles/360043499573-How-to-set-up-a-reminding-alarm
[mm-currency]: https://help.realbyteapps.com/hc/en-us/articles/360044732214-How-to-change-the-main-currency
[bb-as]: https://apps.apple.com/ph/app/id1032467659
[bb-start]: https://support.budgetbakers.com/hc/en-us/articles/7151352625938-Getting-Started-with-Wallet
[bb-how]: https://budgetbakers.com/en/how-to-start/
[bb-new]: https://budgetbakers.com/whats-new-wallet
[bb-dark]: https://support.budgetbakers.com/hc/en-us/articles/7182553865746-Enable-or-Disable-Dark-mode
[bb-bio]: https://support.budgetbakers.com/hc/en-us/articles/7181476227474-Setup-Fingerprint-or-Face-ID-recognition
[bb-pin]: https://support.budgetbakers.com/hc/en-us/articles/14905550660754-Enable-Change-or-Reset-your-PIN
[bb-day]: https://support.budgetbakers.com/hc/en-us/articles/12212663489298-Setup-Initial-day-of-the-month
[bb-export]: https://support.budgetbakers.com/hc/en-us/articles/7151606064018
[bb-delete]: https://support.budgetbakers.com/hc/en-us/articles/11769522932882
[bb-settings]: https://support.budgetbakers.com/hc/en-us/sections/6961345548818-User-Settings
[bb-uv]: https://wallet.uservoice.com/forums/195072-general/suggestions/46630117-couple-of-sugguest
[ynab-start]: https://support.ynab.com/en_us/getting-started-with-ynab-BJBFUjkUGg.md
[ynab-trial]: https://support.ynab.com/en_us/your-ynab-trial-ry87vWAc.md
[ynab-plan]: https://support.ynab.com/en_us/creating-a-new-plan-Hyl4uc5Cq.md
[ynab-settings]: https://support.ynab.com/en_us/how-to-adjust-your-plan-settings-SyFt35cAq.md
[ynab-notif]: https://support.ynab.com/en_us/managing-notifications-a-guide-HySdCwtCc.md
[ynab-lock]: https://support.ynab.com/en_us/how-to-enable-and-disable-touch-id-face-id-and-app-lock-SyjrFNtR5.md
[ynab-hide]: https://support.ynab.com/en_us/hide-amounts-ry0jgLaOJg.md
[ynab-a11y]: https://support.ynab.com/en_us/accessibility-tools-and-features-an-overview-HkmxC7W1j.md
[ynab-dark]: https://support.ynab.com/en_us/how-to-enable-dark-mode-rJQOmvYA9.md
[ynab-export]: https://support.ynab.com/en_us/how-to-export-plan-data-Sy_CouWA9.md
[ynab-month]: https://support.ynab.com/en_us/when-the-month-rolls-over-a-guide-rkyyd6qC9.md
[mo-faq]: https://www.monefy.com/help-center
[mo-site]: https://monefy.com/
[mo-as]: https://apps.apple.com/ph/app/monefy-money-tracker/id1212024409
[sp-as]: https://apps.apple.com/ph/app/spendee-budget-app-planner/id635861140
[sp-support]: https://www.spendee.com/support
[sp-help]: https://www.spendee.com/help/
[sp-setup]: https://www.spendee.com/help/set-up-account/
[sp-dark]: https://www.spendee.com/help/dark-mode/
[sp-pass]: https://www.spendee.com/help/passcode-face-id/
[bc-settings]: https://new.bluecoinsapp.com/settings/
[bc-appear]: https://new.bluecoinsapp.com/settings/appearance/
[bc-date]: https://new.bluecoinsapp.com/settings/date/
[bc-currency]: https://new.bluecoinsapp.com/settings/currency/
[bc-notif]: https://new.bluecoinsapp.com/settings/notifications/
[bc-security]: https://new.bluecoinsapp.com/settings/password/
[bc-data]: https://new.bluecoinsapp.com/settings/data/
[bc-guide]: https://new.bluecoinsapp.com/guide/introduction/
[bc-privacy]: https://www.bluecoinsapp.com/?p=43
[bc-appwisp]: https://appwisp.com/app/android/com.rammigsoftware.bluecoins
