// Profile activity is one pass over attempt timestamps. No rollup table.

export const ACTIVITY_DAYS = 84;

export type ActivityCell = {
  day: string;
  count: number;
};

export type MasteryCounts = {
  fresh: number;
  learning: number;
  review: number;
  dueNow: number;
};

function dayKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfLocalDay(now: number): Date {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function activityGrid(timestamps: readonly number[], now: number): ActivityCell[] {
  const counts = new Map<string, number>();
  for (const timestamp of timestamps) {
    const key = dayKey(new Date(timestamp));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const today = startOfLocalDay(now);
  const cells: ActivityCell[] = [];
  for (let offset = ACTIVITY_DAYS - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const day = dayKey(date);
    cells.push({ day, count: counts.get(day) ?? 0 });
  }
  return cells;
}

export function masteryCounts(
  rows: readonly { state: number; due: number }[],
  now: number,
): MasteryCounts {
  const counts: MasteryCounts = { fresh: 0, learning: 0, review: 0, dueNow: 0 };
  for (const row of rows) {
    if (row.state === 0) {
      counts.fresh += 1;
    } else if (row.state === 1 || row.state === 3) {
      counts.learning += 1;
    } else if (row.state === 2) {
      counts.review += 1;
    }
    if (row.due <= now) {
      counts.dueNow += 1;
    }
  }
  return counts;
}
