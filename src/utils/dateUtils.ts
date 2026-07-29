export function getEquipe(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const start = new Date(2026, 6, 1); // Reference start date: July 1, 2026
  const diffDays = Math.floor((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const equipes = ['A', 'B', 'C', 'D'];
  return equipes[((diffDays % 4) + 4) % 4];
}

export function formatDateToISO(year: number, monthZeroBased: number, day: number): string {
  const y = String(year);
  const m = String(monthZeroBased + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateInPast(year: number, monthZeroBased: number, day: number): boolean {
  const checkDate = new Date(year, monthZeroBased, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return checkDate < today;
}

export function getHoursColor(hours: number): string {
  const min = 12;
  const max = 48;
  let pct = (hours - min) / (max - min);
  pct = Math.max(0, Math.min(1, pct));
  
  let r: number, g: number, b: number;
  if (pct < 0.5) {
    let p2 = pct * 2;
    r = Math.round(52 + p2 * (251 - 52));
    g = Math.round(211 + p2 * (191 - 211));
    b = Math.round(153 + p2 * (36 - 153));
  } else {
    let p2 = (pct - 0.5) * 2;
    r = Math.round(251 + p2 * (248 - 251));
    g = Math.round(191 + p2 * (113 - 191));
    b = Math.round(36 + p2 * (113 - 36));
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatClaimedAt(claimedAt?: number | string): string {
  if (!claimedAt) return '';
  const date = typeof claimedAt === 'number' ? new Date(claimedAt) : new Date(claimedAt);
  if (isNaN(date.getTime())) return '';
  const dateStr = date.toLocaleDateString('pt-BR');
  const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `${dateStr} às ${timeStr}`;
}
