import { escapeHtml, formatScore, formatTiebreak, toFa } from './persian';
import { TIEBREAK_SHORT, getResultPoints } from './tiebreaks';

const SYSTEM_NAMES = {
  swiss: 'سیستم سوئیسی (الگوریتم هلندی)',
  'round-robin': 'سیستم دوره‌ای (برگر)',
  knockout: 'سیستم حذفی تک‌حذفی',
};

const CHESS_EMBLEM_SVG = `
<svg width="42" height="42" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="pBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop stop-color="#667eea"/>
      <stop offset="1" stop-color="#764ba2"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#pBg)"/>
  <path d="M24 16L27 11L32 14.5L37 11L40 16H24Z" fill="#fbbf24"/>
  <path d="M20 49C20 46.5 22 45 24.5 45H39.5C42 45 44 46.5 44 49V51.5C44 52.8 43 53.5 41.8 53.5H22.2C21 53.5 20 52.8 20 51.5V49Z" fill="#ffffff"/>
  <path d="M23.5 43H40.5C40.5 36.5 38.5 30.8 36 26.8C39.2 26 41.8 23.8 42.3 20.5C42.5 19 41.5 17.6 40 17.3L36 16.5L34 14.3C32.2 14.3 30.2 15.4 29 17C26.2 17.8 23.6 20 22.6 23L20.8 28.4C20.3 30 21.3 31.8 23 32.3L26 33C27 33.2 28.3 32.8 29.1 31.7L30.6 29.6C30 34.2 27 38.6 23.5 43Z" fill="#ffffff"/>
  <circle cx="30.2" cy="21.5" r="1.5" fill="#667eea"/>
</svg>`;

const MEDAL_SVGS = {
  1: `<svg width="46" height="46" viewBox="0 0 48 48"><circle cx="24" cy="27" r="16" fill="#f59e0b" stroke="#b45309" stroke-width="2"/><circle cx="24" cy="27" r="12" fill="#fde68a"/><path d="M16 5L22 14H14L10 5H16ZM32 5L26 14H34L38 5H32Z" fill="#dc2626"/><text x="24" y="33" text-anchor="middle" font-size="16" font-weight="900" fill="#92400e">۱</text></svg>`,
  2: `<svg width="42" height="42" viewBox="0 0 48 48"><circle cx="24" cy="27" r="15" fill="#94a3b8" stroke="#475569" stroke-width="2"/><circle cx="24" cy="27" r="11" fill="#e2e8f0"/><path d="M16 5L22 14H14L10 5H16ZM32 5L26 14H34L38 5H32Z" fill="#2563eb"/><text x="24" y="33" text-anchor="middle" font-size="15" font-weight="900" fill="#334155">۲</text></svg>`,
  3: `<svg width="40" height="40" viewBox="0 0 48 48"><circle cx="24" cy="27" r="15" fill="#d97706" stroke="#78350f" stroke-width="2"/><circle cx="24" cy="27" r="11" fill="#fed7aa"/><path d="M16 5L22 14H14L10 5H16ZM32 5L26 14H34L38 5H32Z" fill="#059669"/><text x="24" y="33" text-anchor="middle" font-size="15" font-weight="900" fill="#7c2d12">۳</text></svg>`,
};

function baseStyles(orientation = 'portrait') {
  return `
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800;900&display=swap');
    @page {
      size: A4 ${orientation};
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      direction: rtl;
      font-family: 'Vazirmatn', 'SF Arabic', 'Tahoma', system-ui, sans-serif;
      color: #1e293b;
      background: #ffffff;
      font-size: 11.5pt;
      line-height: 1.55;
    }
    .sheet {
      width: 100%;
    }
    .official-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #5b21b6;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 12px;
    }
    .header-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-titles h1 {
      margin: 0;
      font-size: 16pt;
      font-weight: 900;
      color: #3b0764;
    }
    .header-titles .sub {
      font-size: 10pt;
      color: #475569;
      margin-top: 2px;
    }
    .header-meta {
      text-align: left;
      font-size: 9.5pt;
      color: #334155;
      background: #f5f3ff;
      border: 1px solid #ddd6fe;
      padding: 6px 12px;
      border-radius: 10px;
      min-width: 165px;
    }
    .header-meta div {
      margin: 1px 0;
    }
    .sheet-badge {
      display: inline-block;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: #fff;
      font-weight: 800;
      font-size: 10.5pt;
      padding: 4px 14px;
      border-radius: 999px;
      margin-bottom: 12px;
    }
    table.print-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      font-size: 10pt;
    }
    table.print-table thead {
      display: table-header-group;
    }
    table.print-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table.print-table th {
      background: #4c1d95;
      color: #ffffff;
      font-weight: 700;
      padding: 8px 6px;
      border: 1px solid #4c1d95;
      text-align: center;
      white-space: nowrap;
    }
    table.print-table td {
      padding: 7px 6px;
      border: 1px solid #cbd5e1;
      text-align: center;
      vertical-align: middle;
    }
    table.print-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    table.print-table td.text-right, table.print-table th.text-right {
      text-align: right;
      padding-right: 10px;
    }
    .player-cell {
      text-align: right !important;
      padding-right: 10px !important;
    }
    .player-name {
      font-weight: 700;
      color: #0f172a;
      font-size: 10.5pt;
    }
    .player-meta {
      font-size: 8.5pt;
      color: #64748b;
    }
    .color-dot {
      display: inline-block;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      margin-left: 5px;
      vertical-align: middle;
    }
    .color-white {
      background: #ffffff;
      border: 1.5px solid #334155;
    }
    .color-black {
      background: #0f172a;
      border: 1.5px solid #0f172a;
    }
    .result-box {
      display: inline-block;
      min-width: 72px;
      padding: 3px 8px;
      border-radius: 6px;
      font-weight: 800;
      font-size: 10.5pt;
      letter-spacing: 0.5px;
    }
    .result-filled {
      background: #ede9fe;
      color: #4c1d95;
      border: 1px solid #c4b5fd;
    }
    .result-blank {
      border: 1.5px dashed #94a3b8;
      color: #94a3b8;
      background: #ffffff;
    }
    .sig-line {
      display: inline-block;
      width: 70px;
      border-bottom: 1px dotted #94a3b8;
      height: 16px;
    }
    .bye-box {
      margin-top: 12px;
      padding: 9px 14px;
      background: #fefce8;
      border: 1.5px solid #fde047;
      border-radius: 10px;
      font-size: 10pt;
      color: #854d0e;
      font-weight: 600;
    }
    .top-row {
      background: #f5f3ff !important;
    }
    .rank-1 { background: #fef9c3 !important; }
    .rank-2 { background: #f1f5f9 !important; }
    .rank-3 { background: #ffedd5 !important; }
    .rank-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      font-weight: 800;
      font-size: 10pt;
    }
    .rank-pill.gold { background: #f59e0b; color: #fff; }
    .rank-pill.silver { background: #64748b; color: #fff; }
    .rank-pill.bronze { background: #c2410c; color: #fff; }
    .score-strong {
      font-weight: 900;
      font-size: 11pt;
      color: #4c1d95;
    }
    .footer-sign {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 9.5pt;
      color: #475569;
      break-inside: avoid;
    }
    .sign-block {
      text-align: center;
      min-width: 170px;
    }
    .sign-block .line {
      margin-top: 28px;
      border-top: 1px solid #64748b;
      padding-top: 4px;
      font-weight: 700;
      color: #1e293b;
    }
    .legend {
      margin-top: 10px;
      font-size: 8.5pt;
      color: #64748b;
    }

    /* Podium Poster Styles */
    .poster-frame {
      border: 3px double #5b21b6;
      border-radius: 18px;
      padding: 20px 22px;
      min-height: 264mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: linear-gradient(180deg, #faf5ff 0%, #ffffff 28%, #ffffff 100%);
    }
    .poster-hero {
      text-align: center;
      padding-bottom: 14px;
      border-bottom: 2px solid #e9d5ff;
    }
    .poster-hero .org {
      font-size: 11pt;
      font-weight: 700;
      color: #6d28d9;
      margin-bottom: 4px;
    }
    .poster-hero h1 {
      margin: 4px 0;
      font-size: 22pt;
      font-weight: 900;
      color: #3b0764;
    }
    .poster-hero .title-pill {
      display: inline-block;
      margin-top: 8px;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: #fff;
      padding: 6px 24px;
      border-radius: 999px;
      font-size: 12.5pt;
      font-weight: 800;
    }
    .podium-grid {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 14px;
      margin: 22px 0 18px;
    }
    .podium-card {
      flex: 1;
      max-width: 210px;
      border-radius: 16px;
      padding: 14px 10px;
      text-align: center;
      border: 2px solid #e2e8f0;
      background: #ffffff;
    }
    .podium-card.first {
      border-color: #f59e0b;
      background: linear-gradient(180deg, #fffbeb 0%, #ffffff 100%);
      padding-top: 20px;
      padding-bottom: 20px;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.18);
    }
    .podium-card.second {
      border-color: #94a3b8;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
    }
    .podium-card.third {
      border-color: #ea580c;
      background: linear-gradient(180deg, #fff7ed 0%, #ffffff 100%);
    }
    .podium-rank-label {
      font-size: 10pt;
      font-weight: 800;
      margin: 6px 0 4px;
      color: #475569;
    }
    .podium-card.first .podium-rank-label { color: #b45309; font-size: 11pt; }
    .podium-player {
      font-size: 13pt;
      font-weight: 900;
      color: #0f172a;
      margin: 4px 0;
    }
    .podium-team {
      font-size: 9.5pt;
      color: #64748b;
    }
    .podium-score {
      display: inline-block;
      margin-top: 8px;
      padding: 3px 12px;
      border-radius: 999px;
      background: #4c1d95;
      color: #fff;
      font-weight: 800;
      font-size: 10pt;
    }

    /* Certificate Landscape Page */
    .cert-page {
      width: 100%;
      height: 184mm;
      border: 8px double #5b21b6;
      border-radius: 18px;
      padding: 18px 28px;
      background: radial-gradient(circle at top left, #f5f3ff, #ffffff 55%, #fffbeb 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
      position: relative;
      page-break-after: always;
      break-after: page;
    }
    .cert-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .cert-inner {
      border: 1.5px solid #c4b5fd;
      border-radius: 12px;
      padding: 18px 26px;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .cert-bismillah {
      font-size: 11pt;
      font-weight: 700;
      color: #6d28d9;
    }
    .cert-title {
      font-size: 26pt;
      font-weight: 900;
      color: #3b0764;
      margin: 4px 0;
    }
    .cert-subtitle {
      font-size: 12pt;
      font-weight: 700;
      color: #b45309;
    }
    .cert-body {
      font-size: 13.5pt;
      line-height: 2.1;
      color: #1e293b;
      max-width: 88%;
      margin: 6px auto;
    }
    .cert-name {
      display: inline-block;
      font-size: 20pt;
      font-weight: 900;
      color: #4c1d95;
      border-bottom: 2px solid #f59e0b;
      padding: 0 18px 2px;
      margin: 4px 6px;
    }
    .cert-rank-badge {
      display: inline-block;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #fff;
      font-weight: 900;
      padding: 2px 16px;
      border-radius: 999px;
      font-size: 13pt;
    }
    .cert-footer {
      display: flex;
      justify-content: space-around;
      margin-top: 10px;
    }

    /* Bracket Print */
    .bracket-wrap {
      display: flex;
      gap: 14px;
      align-items: stretch;
      margin-top: 12px;
    }
    .bracket-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-around;
      gap: 10px;
    }
    .bracket-col-title {
      text-align: center;
      background: #4c1d95;
      color: #fff;
      font-weight: 800;
      font-size: 10pt;
      padding: 5px 8px;
      border-radius: 8px;
      margin-bottom: 6px;
    }
    .bracket-match {
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
      font-size: 9.5pt;
      background: #fff;
    }
    .bracket-slot {
      display: flex;
      justify-content: space-between;
      padding: 5px 8px;
      border-bottom: 1px solid #e2e8f0;
    }
    .bracket-slot:last-child { border-bottom: none; }
    .bracket-slot.winner { background: #ede9fe; font-weight: 800; color: #3b0764; }
  </style>`;
}

function renderOfficialHeader(tournament, badgeText, extraMeta = []) {
  const name = escapeHtml(tournament?.name || 'مسابقات شطرنج دانش‌آموزی');
  const org = escapeHtml(tournament?.organizer || 'واحد تربیت‌بدنی و مسابقات مدرسه');
  const date = escapeHtml(toFa(tournament?.date || ''));
  const sys = SYSTEM_NAMES[tournament?.system] || 'سوئیسی';

  return `
  <div class="official-header">
    <div class="header-brand">
      ${CHESS_EMBLEM_SVG}
      <div class="header-titles">
        <h1>${name}</h1>
        <div class="sub">${org} — ${sys}</div>
      </div>
    </div>
    <div class="header-meta">
      ${date ? `<div><strong>تاریخ:</strong> ${date}</div>` : ''}
      ${extraMeta.map((m) => `<div>${m}</div>`).join('')}
    </div>
  </div>
  <div class="sheet-badge">${escapeHtml(badgeText)}</div>`;
}

function renderSignatureFooter(arbiterName = '', managerName = '') {
  return `
  <div class="footer-sign">
    <div class="sign-block">
      <div>${escapeHtml(arbiterName)}</div>
      <div class="line">نام و امضای داور / مسئول برگزاری</div>
    </div>
    <div class="sign-block">
      <div>${escapeHtml(managerName)}</div>
      <div class="line">تأیید و مهر مدیریت آموزشگاه</div>
    </div>
  </div>`;
}

function executePrint(htmlDocument, title = 'چاپ گزارش مسابقه') {
  const openFallback = () => {
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(htmlDocument);
      w.document.close();
      w.document.title = title;
      w.focus();
      setTimeout(() => w.print(), 450);
    }
  };

  try {
    const existing = document.getElementById('__chess_print_frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = '__chess_print_frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    let printed = false;
    const trigger = () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {
        openFallback();
      }
    };

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(htmlDocument);
    doc.close();
    doc.title = title;

    const waitAndPrint = () => {
      const fontsReady = iframe.contentWindow?.document?.fonts?.ready;
      if (fontsReady) {
        Promise.race([fontsReady, new Promise((res) => setTimeout(res, 1200))]).then(() =>
          setTimeout(trigger, 180)
        );
      } else {
        setTimeout(trigger, 320);
      }
    };

    iframe.onload = waitAndPrint;
    // Safety fallback if onload already fired synchronously
    setTimeout(waitAndPrint, 500);
  } catch {
    openFallback();
  }
}

function formatResultLabel(result) {
  switch (result) {
    case '1-0': return '۱ - ۰';
    case '0-1': return '۰ - ۱';
    case '0.5-0.5': return '½ - ½';
    case '1-0F': return '۱ - ۰ (فنی)';
    case '0-1F': return '۰ - ۱ (فنی)';
    case '0-0F': return '۰ - ۰ (فنی)';
    case 'BYE': return 'استراحت';
    default: return '';
  }
}

/**
 * 1. چاپ برگه قرعه‌کشی دور (Pairing Sheet)
 */
export function printPairingSheet({
  tournament,
  round,
  players,
  standings,
  blankResults = false,
  showSignatures = true,
  arbiterName = '',
  managerName = '',
}) {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const scoreMap = new Map(standings.map((s) => [s.player.id, s.score]));

  const normalGames = (round?.games || []).filter((g) => g.result !== 'BYE' && g.blackId);
  const byeGames = (round?.games || []).filter((g) => g.result === 'BYE' || !g.blackId);

  const rowsHtml = normalGames
    .map((g) => {
      const w = playerMap.get(g.whiteId);
      const b = playerMap.get(g.blackId);
      const wScore = scoreMap.get(g.whiteId);
      const bScore = scoreMap.get(g.blackId);
      const resLabel = !blankResults && g.result !== 'PENDING' ? formatResultLabel(g.result) : '';

      return `
      <tr>
        <td><strong>${toFa(g.board)}</strong></td>
        <td class="player-cell">
          <div class="player-name"><span class="color-dot color-white"></span>${escapeHtml(w?.name || '---')}</div>
          <div class="player-meta">
            ${w?.team ? escapeHtml(w.team) : ''}
            ${w?.rating ? ` • ریتینگ ${toFa(w.rating)}` : ''}
            ${wScore !== undefined ? ` • امتیاز: ${formatScore(wScore)}` : ''}
          </div>
        </td>
        <td>
          ${
            resLabel
              ? `<span class="result-box result-filled">${resLabel}</span>`
              : `<span class="result-box result-blank">&nbsp;&nbsp;&nbsp; - &nbsp;&nbsp;&nbsp;</span>`
          }
        </td>
        <td class="player-cell">
          <div class="player-name"><span class="color-dot color-black"></span>${escapeHtml(b?.name || '---')}</div>
          <div class="player-meta">
            ${b?.team ? escapeHtml(b.team) : ''}
            ${b?.rating ? ` • ریتینگ ${toFa(b.rating)}` : ''}
            ${bScore !== undefined ? ` • امتیاز: ${formatScore(bScore)}` : ''}
          </div>
        </td>
        ${showSignatures ? '<td><span class="sig-line"></span></td>' : ''}
      </tr>`;
    })
    .join('');

  const byeHtml = byeGames.length
    ? `<div class="bye-box">
        بازیکن دارای استراحت (Bye) در این دور (امتیاز ${formatScore(tournament?.byePoints ?? 1)}):
        ${byeGames
          .map((bg) => {
            const p = playerMap.get(bg.whiteId);
            return `<strong>${escapeHtml(p?.name || '---')}</strong>${p?.team ? ` (${escapeHtml(p.team)})` : ''}`;
          })
          .join(' ، ')}
      </div>`
    : '';

  const roundTitle = round?.label
    ? `برگه قرعه‌کشی دور ${toFa(round.number)} — ${round.label}`
    : `برگه قرعه‌کشی دور ${toFa(round?.number || 1)}`;

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>${escapeHtml(roundTitle)}</title>${baseStyles('portrait')}</head><body>
    <div class="sheet">
      ${renderOfficialHeader(tournament, roundTitle, [
        `<strong>شماره دور:</strong> ${toFa(round?.number || 1)} از ${toFa(tournament?.totalRounds || 1)}`,
        `<strong>تعداد میزها:</strong> ${toFa(normalGames.length)} میز`,
      ])}
      <table class="print-table">
        <thead>
          <tr>
            <th style="width:46px">میز</th>
            <th class="text-right">مهره سفید (White)</th>
            <th style="width:105px">نتیجه</th>
            <th class="text-right">مهره سیاه (Black)</th>
            ${showSignatures ? '<th style="width:88px">امضا</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="5">بازی‌ای در این دور ثبت نشده است.</td></tr>'}
        </tbody>
      </table>
      ${byeHtml}
      ${renderSignatureFooter(arbiterName, managerName)}
    </div>
  </body></html>`;

  executePrint(html, roundTitle);
}

/**
 * 2. چاپ جدول رده‌بندی نهایی و رسمی (Standings Report)
 */
export function printStandingsReport({
  tournament,
  standings,
  roundsCount,
  arbiterName = '',
  managerName = '',
}) {
  const topN = Number(tournament?.topN || 3);
  const tbKeys = (tournament?.tiebreakOrder || ['buchholz', 'buchholzCut1', 'sonnebornBerger', 'wins']).slice(0, 4);

  const rowsHtml = standings
    .map((row) => {
      const rankClass =
        row.rank === 1 ? 'rank-1' : row.rank === 2 ? 'rank-2' : row.rank === 3 ? 'rank-3' : row.rank <= topN ? 'top-row' : '';
      const pillClass =
        row.rank === 1 ? 'gold' : row.rank === 2 ? 'silver' : row.rank === 3 ? 'bronze' : '';
      return `
      <tr class="${rankClass}">
        <td><span class="rank-pill ${pillClass}">${toFa(row.rank)}</span></td>
        <td class="player-cell">
          <div class="player-name">${escapeHtml(row.player.name)}</div>
          ${row.player.team ? `<div class="player-meta">${escapeHtml(row.player.team)}</div>` : ''}
        </td>
        <td>${row.player.rating ? toFa(row.player.rating) : '—'}</td>
        <td>${toFa(row.played)}</td>
        <td>${toFa(row.wins)}</td>
        <td>${toFa(row.draws)}</td>
        <td>${toFa(row.losses)}</td>
        <td class="score-strong">${formatScore(row.score)}</td>
        ${tbKeys.map((k) => `<td>${formatTiebreak(row[k])}</td>`).join('')}
      </tr>`;
    })
    .join('');

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>جدول رده‌بندی نهایی</title>${baseStyles('portrait')}</head><body>
    <div class="sheet">
      ${renderOfficialHeader(tournament, 'جدول رده‌بندی رسمی و نهایی مسابقات', [
        `<strong>تعداد شرکت‌کنندگان:</strong> ${toFa(standings.length)} نفر`,
        `<strong>دورهای برگزارشده:</strong> ${toFa(roundsCount)} از ${toFa(tournament?.totalRounds || roundsCount)}`,
      ])}
      <table class="print-table">
        <thead>
          <tr>
            <th style="width:44px">رتبه</th>
            <th class="text-right">نام بازیکن / تیم</th>
            <th style="width:58px">ریتینگ</th>
            <th style="width:40px">بازی</th>
            <th style="width:38px">برد</th>
            <th style="width:42px">تساوی</th>
            <th style="width:42px">باخت</th>
            <th style="width:56px">امتیاز</th>
            ${tbKeys.map((k) => `<th style="width:56px">${TIEBREAK_SHORT[k] || k}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      <div class="legend">
        <strong>راهنمای پوئن‌شکنی (به ترتیب اولویت):</strong>
        BH = بوخهولتز کامل • BH-C1 = بوخهولتز کات-۱ • BH-M = بوخهولتز میانه • SB = سونه‌بورن-برگر • DE = رویارویی مستقیم
        — ردیف‌های هایلایت‌شده نشان‌دهنده ${toFa(topN)} نفر برتر مسابقه هستند.
      </div>
      ${renderSignatureFooter(arbiterName, managerName)}
    </div>
  </body></html>`;

  executePrint(html, 'جدول رده‌بندی نهایی');
}

/**
 * 3. چاپ پوستر نفرات برتر و سکوی قهرمانی (Top-N Podium Poster)
 */
export function printTopWinnersPoster({
  tournament,
  standings,
  topCount,
  arbiterName = '',
  managerName = '',
}) {
  const n = Math.max(1, Math.min(Number(topCount || tournament?.topN || 5), standings.length));
  const winners = standings.slice(0, n);
  const first = winners[0];
  const second = winners[1];
  const third = winners[2];

  const podiumCard = (item, cls, label, medalKey) => {
    if (!item) return '';
    return `
    <div class="podium-card ${cls}">
      <div>${MEDAL_SVGS[medalKey]}</div>
      <div class="podium-rank-label">${label}</div>
      <div class="podium-player">${escapeHtml(item.player.name)}</div>
      <div class="podium-team">${escapeHtml(item.player.team || 'بازیکن آزاد')}</div>
      <div class="podium-score">امتیاز: ${formatScore(item.score)}</div>
    </div>`;
  };

  const honorRows = winners
    .map(
      (w) => `
      <tr class="${w.rank <= 3 ? `rank-${w.rank}` : 'top-row'}">
        <td><strong>${toFa(w.rank)}</strong></td>
        <td class="player-cell"><strong>${escapeHtml(w.player.name)}</strong></td>
        <td>${escapeHtml(w.player.team || '—')}</td>
        <td>${toFa(w.wins)} برد / ${toFa(w.draws)} تساوی</td>
        <td class="score-strong">${formatScore(w.score)}</td>
        <td>${formatTiebreak(w.buchholz)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>نفرات برتر مسابقه</title>${baseStyles('portrait')}</head><body>
    <div class="poster-frame">
      <div>
        <div class="poster-hero">
          <div style="display:flex;justify-content:center;margin-bottom:8px;">${CHESS_EMBLEM_SVG}</div>
          <div class="org">${escapeHtml(tournament?.organizer || 'مدیریت مسابقات دانش‌آموزی')}</div>
          <h1>${escapeHtml(tournament?.name || 'مسابقات شطرنج دانش‌آموزی')}</h1>
          <div style="font-size:10pt;color:#64748b;">تاریخ برگزاری: ${escapeHtml(toFa(tournament?.date || ''))}</div>
          <div class="title-pill">★ اسامی ${toFa(n)} نفر برتر و برگزیدگان مسابقه ★</div>
        </div>

        <div class="podium-grid">
          ${podiumCard(second, 'second', 'مقام دوم (نایب‌قهرمان)', 2)}
          ${podiumCard(first, 'first', 'مقام اول (قهرمان)', 1)}
          ${podiumCard(third, 'third', 'مقام سوم', 3)}
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th style="width:54px">مقام</th>
              <th class="text-right">نام و نام خانوادگی</th>
              <th>کلاس / تیم</th>
              <th>عملکرد</th>
              <th style="width:74px">امتیاز</th>
              <th style="width:78px">بوخهولتز</th>
            </tr>
          </thead>
          <tbody>
            ${honorRows}
          </tbody>
        </table>
      </div>

      ${renderSignatureFooter(arbiterName, managerName)}
    </div>
  </body></html>`;

  executePrint(html, 'اسامی نفرات برتر مسابقه');
}

/**
 * 4. چاپ لوح تقدیر / گواهی‌نامه قهرمانی نفرات برتر (A4 Landscape, 1 per page)
 */
export function printCertificates({
  tournament,
  standings,
  topCount = 3,
  arbiterName = '',
  managerName = '',
}) {
  const n = Math.max(1, Math.min(Number(topCount || 3), standings.length));
  const winners = standings.slice(0, n);
  const rankTitles = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم'];

  const pagesHtml = winners
    .map((w) => {
      const rankWord = rankTitles[w.rank - 1] || `${toFa(w.rank)}م`;
      const medal = MEDAL_SVGS[w.rank] || CHESS_EMBLEM_SVG;
      return `
      <div class="cert-page">
        <div class="cert-inner">
          <div>
            <div class="cert-bismillah">به نام خداوند جان و خرد</div>
            <div style="margin:8px auto 2px;">${medal}</div>
            <div class="cert-title">لوح تقدیر و گواهی افتخار</div>
            <div class="cert-subtitle">${escapeHtml(tournament?.organizer || 'مدیریت آموزشگاه و واحد تربیت‌بدنی')}</div>
          </div>

          <div class="cert-body">
            بدین‌وسیله با نهایت افتخار گواهی می‌شود دانش‌آموز گرامی
            <br/>
            <span class="cert-name">${escapeHtml(w.player.name)}</span>
            ${w.player.team ? `<span>(${escapeHtml(w.player.team)})</span>` : ''}
            <br/>
            با کسب امتیاز <strong>${formatScore(w.score)}</strong> موفق به احراز
            <span class="cert-rank-badge">مقام ${rankWord}</span>
            در <strong>${escapeHtml(tournament?.name || 'مسابقات شطرنج دانش‌آموزی')}</strong>
            ${tournament?.date ? `در تاریخ ${escapeHtml(toFa(tournament.date))}` : ''}
            گردید. موفقیت روزافزون ایشان را در تمامی عرصه‌های علمی و ورزشی آرزومندیم.
          </div>

          <div class="cert-footer">
            <div class="sign-block">
              <div>${escapeHtml(arbiterName)}</div>
              <div class="line">داور و مسئول برگزاری مسابقات</div>
            </div>
            <div class="sign-block">
              <div>${escapeHtml(managerName)}</div>
              <div class="line">مدیریت آموزشگاه / برگزارکننده</div>
            </div>
          </div>
        </div>
      </div>`;
    })
    .join('');

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>لوح تقدیر نفرات برتر</title>${baseStyles('landscape')}</head><body>
    ${pagesHtml}
  </body></html>`;

  executePrint(html, 'لوح تقدیر نفرات برتر');
}

/**
 * 5. چاپ رده‌بندی تیمی / کلاسی
 */
export function printTeamStandings({ tournament, teams, arbiterName = '', managerName = '' }) {
  const rowsHtml = teams
    .map(
      (t) => `
      <tr class="${t.rank <= 3 ? `rank-${t.rank}` : ''}">
        <td><strong>${toFa(t.rank)}</strong></td>
        <td class="player-cell">
          <div class="player-name">${escapeHtml(t.team)}</div>
          <div class="player-meta">${t.members.map((m) => `${escapeHtml(m.player.name)} (${formatScore(m.score)})`).join(' ، ')}</div>
        </td>
        <td>${toFa(t.members.length)} نفر</td>
        <td>${toFa(t.totalWins)}</td>
        <td>${formatTiebreak(t.avgScore)}</td>
        <td class="score-strong">${formatScore(t.totalScore)}</td>
        <td>${formatTiebreak(t.totalBuchholz)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>رده‌بندی تیمی</title>${baseStyles('portrait')}</head><body>
    <div class="sheet">
      ${renderOfficialHeader(tournament, 'جدول رده‌بندی تیمی و کلاسی مسابقات', [
        `<strong>تعداد تیم‌ها:</strong> ${toFa(teams.length)} تیم`,
      ])}
      <table class="print-table">
        <thead>
          <tr>
            <th style="width:48px">رتبه</th>
            <th class="text-right">نام تیم / کلاس و اعضا</th>
            <th style="width:68px">تعداد اعضا</th>
            <th style="width:60px">کل بردها</th>
            <th style="width:74px">میانگین</th>
            <th style="width:76px">مجموع امتیاز</th>
            <th style="width:78px">مجموع BH</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="7">تیمی ثبت نشده است.</td></tr>'}
        </tbody>
      </table>
      ${renderSignatureFooter(arbiterName, managerName)}
    </div>
  </body></html>`;

  executePrint(html, 'جدول رده‌بندی تیمی');
}

/**
 * 6. چاپ نمودار حذفی (Knockout Bracket — A4 Landscape)
 */
export function printKnockoutBracket({ tournament, rounds, players, arbiterName = '', managerName = '' }) {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const byePoints = Number(tournament?.byePoints ?? 1);

  const colsHtml = (rounds || [])
    .map((r) => {
      const matchesHtml = (r.games || [])
        .map((g) => {
          const w = playerMap.get(g.whiteId);
          const b = g.blackId ? playerMap.get(g.blackId) : null;
          const [wPts, bPts] = getResultPoints(g.result, byePoints);
          const wWin = g.result === 'BYE' || (wPts !== null && wPts > bPts);
          const bWin = b && wPts !== null && bPts > wPts;

          return `
          <div class="bracket-match">
            <div class="bracket-slot ${wWin ? 'winner' : ''}">
              <span>${escapeHtml(w?.name || '---')}</span>
              <strong>${wPts !== null ? formatScore(wPts) : '—'}</strong>
            </div>
            <div class="bracket-slot ${bWin ? 'winner' : ''}">
              <span>${b ? escapeHtml(b.name) : 'استراحت (Bye)'}</span>
              <strong>${b && bPts !== null ? formatScore(bPts) : '—'}</strong>
            </div>
          </div>`;
        })
        .join('');

      return `
      <div class="bracket-col">
        <div class="bracket-col-title">${escapeHtml(r.label || `دور ${toFa(r.number)}`)}</div>
        ${matchesHtml}
      </div>`;
    })
    .join('');

  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><title>نمودار حذفی مسابقه</title>${baseStyles('landscape')}</head><body>
    <div class="sheet">
      ${renderOfficialHeader(tournament, 'نمودار درختی (جدول حذفی) مسابقات', [
        `<strong>تعداد بازیکنان:</strong> ${toFa(players.length)} نفر`,
      ])}
      <div class="bracket-wrap">${colsHtml}</div>
      ${renderSignatureFooter(arbiterName, managerName)}
    </div>
  </body></html>`;

  executePrint(html, 'نمودار حذفی مسابقه');
}
