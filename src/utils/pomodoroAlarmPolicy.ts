const CONTACT_WINDOW_MS = 60_000;

export function isRecentPomodoroDeadline(deadline: number, now = Date.now()): boolean {
  const overdue = now - deadline;
  return overdue >= 0 && overdue < CONTACT_WINDOW_MS;
}

export function formatPomodoroTabTitle(seconds: number, original: string): string {
  const remaining = Math.max(0, Math.floor(seconds));
  return `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')} · ${original}`;
}
