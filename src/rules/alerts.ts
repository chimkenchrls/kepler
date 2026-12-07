// Live alerts: what Kepler already knows you should act on (spec: docs/superpowers/specs/2026-12-02-top-bar-and-alerts-design.md).
import type { Href } from 'expo-router';

import type { CycleKind } from '../db/daily';
import type { Daily } from './daily';
import { formatAmount } from './money';

export type Alert = { key: string; text: string; href: Href };

/** Today's-number alerts, then one per over-limit line, then Backup, then a new version. Each shows only while its condition holds. */
export function listAlerts({ daily, kind, over, backup, update }: {
  daily: Daily;
  kind: CycleKind;
  over: { name: string; over: number }[];
  backup: { nudge: boolean; label: string };
  update?: string | null;
}): Alert[] {
  const alerts: Alert[] = [];
  if (daily.state === 'late') alerts.push({ key: 'late', text: `Your ${kind} is late. Log it when it comes.`, href: '/entry' });
  if (daily.state === 'setup') alerts.push({ key: 'setup', text: `Set when your last ${kind} came.`, href: '/settings/daily' });
  if (daily.state === 'noPool') alerts.push({ key: 'noPool', text: "Set at least one Account to Spending to see what's safe to spend.", href: '/accounts' });
  for (const l of over) alerts.push({ key: `over:${l.name}`, text: `${l.name} is ${formatAmount(l.over)} over its limit.`, href: '/budget' });
  if (backup.nudge) alerts.push({ key: 'backup', text: `Back up your changes. Last Backup: ${backup.label}.`, href: '/settings/backup' });
  if (update) alerts.push({ key: 'update', text: `Kepler ${update} is out. Tap to download it, then install it over this one.`, href: 'https://github.com/chimkenchrls/kepler/releases/latest/download/kepler.apk' });
  return alerts;
}
