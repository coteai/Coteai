export type PeriodPreset =
  | 'hoje'
  | 'ontem'
  | 'ultimos_7_dias'
  | 'ultimos_14_dias'
  | 'ultimos_30_dias'
  | 'este_mes'
  | 'mes_passado'
  | 'ultimos_3_meses'
  | 'tudo'
  | 'personalizado';

export interface PeriodOption {
  value: PeriodPreset;
  label: string;
}

export const PERIOD_OPTIONS: PeriodOption[] = [
  { value: 'hoje', label: 'Hoje' },
  { value: 'ontem', label: 'Ontem' },
  { value: 'ultimos_7_dias', label: 'Últimos 7 dias' },
  { value: 'ultimos_14_dias', label: 'Últimos 14 dias' },
  { value: 'ultimos_30_dias', label: 'Últimos 30 dias' },
  { value: 'este_mes', label: 'Este Mês' },
  { value: 'mes_passado', label: 'Mês Anterior' },
  { value: 'ultimos_3_meses', label: 'Últimos 3 Meses' },
  { value: 'tudo', label: 'Todo o Período' },
  { value: 'personalizado', label: 'Personalizado' },
];

export interface DateRangeResult {
  start: Date | null;
  end: Date | null;
  label: string;
}

/**
 * Resolve start and end Date boundaries for a given period preset or custom YYYY-MM-DD strings.
 */
export function getDateRangeForPreset(
  preset: PeriodPreset,
  customStart?: string,
  customEnd?: string
): DateRangeResult {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (preset) {
    case 'hoje':
      return { start: startOfToday, end: endOfToday, label: 'Hoje' };

    case 'ontem': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 1);
      const e = new Date(endOfToday);
      e.setDate(e.getDate() - 1);
      return { start: s, end: e, label: 'Ontem' };
    }

    case 'ultimos_7_dias': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 6);
      return { start: s, end: endOfToday, label: 'Últimos 7 dias' };
    }

    case 'ultimos_14_dias': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 13);
      return { start: s, end: endOfToday, label: 'Últimos 14 dias' };
    }

    case 'ultimos_30_dias': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 29);
      return { start: s, end: endOfToday, label: 'Últimos 30 dias' };
    }

    case 'este_mes': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start: s, end: endOfToday, label: 'Este Mês' };
    }

    case 'mes_passado': {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start: s, end: e, label: 'Mês Anterior' };
    }

    case 'ultimos_3_meses': {
      const s = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0);
      return { start: s, end: endOfToday, label: 'Últimos 3 Meses' };
    }

    case 'personalizado': {
      const s = customStart ? new Date(`${customStart}T00:00:00`) : null;
      const e = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;
      const validS = s && !isNaN(s.getTime()) ? s : null;
      const validE = e && !isNaN(e.getTime()) ? e : null;
      const fmt = (d: Date) => d.toLocaleDateString('pt-BR');
      let label = 'Período Personalizado';
      if (validS && validE) label = `${fmt(validS)} a ${fmt(validE)}`;
      else if (validS) label = `A partir de ${fmt(validS)}`;
      else if (validE) label = `Até ${fmt(validE)}`;
      return { start: validS, end: validE, label };
    }

    case 'tudo':
    default:
      return { start: null, end: null, label: 'Todo o Período' };
  }
}

/**
 * Filter a list of items with `created_at` by the resolved DateRangeResult.
 */
export function filterByDateRange<T extends { created_at?: string }>(
  items: T[],
  range: DateRangeResult
): T[] {
  if (!range.start && !range.end) return items;
  const startMs = range.start ? range.start.getTime() : null;
  const endMs = range.end ? range.end.getTime() : null;

  return items.filter((item) => {
    if (!item.created_at) return false;
    const t = new Date(item.created_at).getTime();
    if (isNaN(t)) return false;
    if (startMs !== null && t < startMs) return false;
    if (endMs !== null && t > endMs) return false;
    return true;
  });
}

/**
 * Format a Date to YYYY-MM-DD in local time for `<input type="date" />`.
 */
export function toLocalDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
