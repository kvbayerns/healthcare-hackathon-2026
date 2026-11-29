import type { OfficeView } from '../dashboard-store';
import type { CampaignRecord, DashboardSnapshot } from './prepare-snapshot';

/** Advance synthetic campaign evidence only in demo mode. Real linked answers always win. */
export function simulateDemoTick(
  state: DashboardSnapshot,
  offices: readonly OfficeView[],
  cells: readonly { group: number }[],
  linked: ReadonlySet<number>,
  demo: boolean,
  now: number,
): boolean {
  if (!demo) return false;
  const officesById = new Map(offices.map(office => [office.id, office]));
  let changed = false;
  const time = new Date(now).toTimeString().slice(0, 5);

  function finish(record: CampaignRecord): void {
    record['demoStreamDone'] = true;
    changed = true;
  }

  function advance(record: CampaignRecord, request: boolean): void {
    if (!record.demoStream || record['demoStreamDone']) return;
    if (!record.targets?.length) { finish(record); return; }
    const responses = record.responses ?? {};
    const remaining = Math.floor(record.targets.length * (request ? 0.88 : 0.8)) - Object.keys(responses).length;
    if (remaining <= 0) { finish(record); return; }
    const pending = record.targets.filter((id): id is number =>
      typeof id === 'number' && officesById.has(id) && !linked.has(id) && !(String(id) in responses));
    const count = Math.min(remaining, pending.length, Math.max(1, Math.ceil(record.targets.length / 14)));
    if (!count) { finish(record); return; }
    record.responses = responses;
    for (const id of pending.slice(0, count)) {
      const office = officesById.get(id)!;
      if (request) {
        const previous = state.overrides[String(id)] as { last?: string; synthetic?: boolean; atMs?: number } | undefined;
        const last = previous?.last ?? office.last;
        const available = ((Math.imul(id, 7919) ^ Number(record.id)) >>> 0) % 10 >= 5;
        const result = last === 'unknown' || last == null ? (available ? 'available' : 'unavailable') : last;
        responses[String(id)] = result;
        if (!previous || previous.synthetic === true || !Number.isFinite(previous.atMs)) {
          state.overrides[String(id)] = { last: result, atMs: now, synthetic: true };
          state.reports.unshift({ name: office.name, group: cells[office.cell]?.group, status: result, time, synthetic: true });
          state.newReports = (state.newReports ?? 0) + 1;
          state.updated = time;
        }
      } else {
        const values = ['yes', 'no', 'no', 'no', 'unaware'];
        responses[String(id)] = values[((Math.imul(id, 7919) ^ Number(record.id)) >>> 0) % values.length];
      }
    }
    if (count === remaining || count === pending.length) finish(record);
    changed = true;
  }

  for (const record of state.requests) advance(record, true);
  for (const record of state.surveys) advance(record, false);
  for (const record of state.messages) {
    if (!record.demoStream || record['demoStreamDone']) continue;
    if (!record.targets?.length) { finish(record); continue; }
    const limit = Math.ceil(record.targets.length * 0.9);
    const read = record.read ?? 0;
    if (read >= limit) { finish(record); continue; }
    record.read = Math.min(limit, read + Math.max(1, Math.ceil(record.targets.length / 14)));
    if (record.read >= limit) finish(record);
    changed = true;
  }
  if (changed && state.reports.length > 100) state.reports = state.reports.slice(0, 100);
  return changed;
}
