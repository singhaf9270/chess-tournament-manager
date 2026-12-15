const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFa(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEn(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function formatScore(num) {
  if (num === null || num === undefined || Number.isNaN(Number(num))) return '۰';
  const n = Number(num);
  if (Math.abs(n - Math.floor(n) - 0.5) < 0.001) {
    const whole = Math.floor(n);
    return whole === 0 ? '½' : `${toFa(whole)}½`;
  }
  const fixed = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
  return toFa(fixed);
}

export function formatTiebreak(num) {
  if (num === null || num === undefined || Number.isNaN(Number(num))) return '۰';
  const n = Number(num);
  if (Number.isInteger(n)) return toFa(n);
  return toFa(n.toFixed(2).replace(/0$/, ''));
}

export function getTodayPersianDate() {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return toFa(new Date().toISOString().slice(0, 10));
  }
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportStandingsCSV(standings, tournamentName, tiebreakOrder, tiebreakLabels) {
  const headers = [
    'رتبه',
    'نام بازیکن',
    'تیم / کلاس',
    'ریتینگ',
    'تعداد بازی',
    'برد',
    'تساوی',
    'باخت',
    'امتیاز',
    ...tiebreakOrder.map((key) => tiebreakLabels[key] || key),
  ];

  const rows = standings.map((s) => [
    s.rank,
    s.player.name,
    s.player.team || '',
    s.player.rating || '',
    s.played,
    s.wins,
    s.draws,
    s.losses,
    s.score,
    ...tiebreakOrder.map((key) => Number((s[key] ?? 0).toFixed(2))),
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\r\n');

  const safeName = (tournamentName || 'standings').replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_');
  downloadFile(csvContent, `${safeName}_standings.csv`, 'text/csv;charset=utf-8');
}

export const SAMPLE_PLAYERS = [
  { name: 'امیرحسین رضایی', team: 'کلاس نهم الف', rating: 1450 },
  { name: 'محمدطاها کریمی', team: 'کلاس نهم ب', rating: 1410 },
  { name: 'پارسا احمدی', team: 'کلاس هشتم الف', rating: 1380 },
  { name: 'آرتین محمدی', team: 'کلاس نهم الف', rating: 1340 },
  { name: 'سبحان حسینی', team: 'کلاس هشتم ب', rating: 1310 },
  { name: 'کیانوش صادقی', team: 'کلاس هفتم الف', rating: 1290 },
  { name: 'مهدی جعفری', team: 'کلاس نهم ب', rating: 1260 },
  { name: 'رضا نوری', team: 'کلاس هشتم الف', rating: 1230 },
  { name: 'علیرضا مرادی', team: 'کلاس هفتم ب', rating: 1200 },
  { name: 'ابوالفضل کاظمی', team: 'کلاس هفتم الف', rating: 1180 },
];
