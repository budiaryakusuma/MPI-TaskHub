export type DeadlineUrgency = 'overdue' | 'urgent' | 'soon' | 'normal';

export interface DeadlineStatus {
  label: string;
  urgency: DeadlineUrgency;
  diffMs: number;
  badgeClass: string;
}

const JAKARTA_TZ = 'Asia/Jakarta';

function getJakartaDateParts(date: Date): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [y, m, d] = formatter.format(date).split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function getDeadlineStatus(deadlineIso: string, now: Date = new Date()): DeadlineStatus {
  const deadline = new Date(deadlineIso);
  const diffMs = deadline.getTime() - now.getTime();

  if (diffMs <= 0) {
    return {
      label: 'Terlambat',
      urgency: 'overdue',
      diffMs,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }

  const diffMinutes = Math.ceil(diffMs / 60000);
  if (diffMinutes < 60) {
    return {
      label: `${diffMinutes} menit lagi`,
      urgency: 'urgent',
      diffMs,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }

  const diffHours = Math.floor(diffMs / 3600000);
  const nowParts = getJakartaDateParts(now);
  const dlParts = getJakartaDateParts(deadline);
  const nowDayMs = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  const dlDayMs = Date.UTC(dlParts.year, dlParts.month - 1, dlParts.day);
  const calendarDaysDiff = Math.round((dlDayMs - nowDayMs) / 86400000);

  if (calendarDaysDiff === 0 || diffHours < 18) {
    return {
      label: `${Math.max(1, diffHours)} jam lagi`,
      urgency: 'urgent',
      diffMs,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }

  if (calendarDaysDiff === 1) {
    return {
      label: 'Besok',
      urgency: 'soon',
      diffMs,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }

  if (calendarDaysDiff <= 3) {
    return {
      label: `${calendarDaysDiff} hari lagi`,
      urgency: 'soon',
      diffMs,
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    };
  }

  return {
    label: `${calendarDaysDiff} hari lagi`,
    urgency: 'normal',
    diffMs,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00+07:00`);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatIndonesianDateTime(
  isoStr: string,
  withTime: boolean = true
): string {
  if (!isoStr) return '-';
  const date = new Date(isoStr);
  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  if (!withTime) {
    return `${datePart} (tanpa jam spesifik)`;
  }

  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(':', '.');

  return `${datePart}, pukul ${timePart} WIB`;
}

export function toJakartaDateInput(isoStr: string): string {
  const parts = getJakartaDateParts(new Date(isoStr));
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${parts.year}-${m}-${d}`;
}

export function toJakartaTimeInput(isoStr: string): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(new Date(isoStr));
}

export function buildJakartaDeadlineIso(dateStr: string, timeStr: string, hasTime: boolean): string {
  const finalTime = hasTime && timeStr ? timeStr : '23:59';
  return `${dateStr}T${finalTime}:00+07:00`;
}
