import React, { useEffect, useState } from 'react';
import { Award, FileSpreadsheet, GitBranch, Printer, Trophy, Users, X } from 'lucide-react';
import { toFa } from '../utils/persian';
import {
  printCertificates,
  printKnockoutBracket,
  printPairingSheet,
  printStandingsReport,
  printTeamStandings,
  printTopWinnersPoster,
} from '../utils/printEngine';

export default function PrintCenterModal({
  open,
  onClose,
  tournament,
  onUpdateTournamentMeta,
  players,
  rounds,
  standings,
  teamStandings,
  defaultRoundNumber,
  notify,
}) {
  const [selectedRound, setSelectedRound] = useState(defaultRoundNumber || (rounds.length ? rounds[rounds.length - 1].number : 1));
  const [blankResults, setBlankResults] = useState(false);
  const [showSignatures, setShowSignatures] = useState(true);
  const [topCount, setTopCount] = useState(tournament?.topN || 3);

  useEffect(() => {
    if (open) {
      setSelectedRound(defaultRoundNumber || (rounds.length ? rounds[rounds.length - 1].number : 1));
      setTopCount(tournament?.topN || 3);
    }
  }, [open, defaultRoundNumber, rounds, tournament?.topN]);

  if (!open) return null;

  const activeRound = rounds.find((r) => r.number === Number(selectedRound)) || rounds[rounds.length - 1];

  const handlePrintPairing = () => {
    if (!activeRound) {
      notify('هنوز دوری قرعه‌کشی نشده است.', 'warning');
      return;
    }
    printPairingSheet({
      tournament,
      round: activeRound,
      players,
      standings,
      blankResults,
      showSignatures,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  const handlePrintStandings = () => {
    if (!standings.length) {
      notify('بازیکنی برای چاپ جدول وجود ندارد.', 'warning');
      return;
    }
    printStandingsReport({
      tournament,
      standings,
      roundsCount: rounds.length,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  const handlePrintPoster = () => {
    if (!standings.length) {
      notify('بازیکنی برای چاپ نفرات برتر وجود ندارد.', 'warning');
      return;
    }
    printTopWinnersPoster({
      tournament,
      standings,
      topCount,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  const handlePrintCertificates = () => {
    if (!standings.length) {
      notify('بازیکنی برای صدور لوح تقدیر وجود ندارد.', 'warning');
      return;
    }
    printCertificates({
      tournament,
      standings,
      topCount,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  const handlePrintTeams = () => {
    if (!teamStandings.length) {
      notify('هیچ بازیکنی دارای نام تیم/کلاس نیست.', 'warning');
      return;
    }
    printTeamStandings({
      tournament,
      teams: teamStandings,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  const handlePrintBracket = () => {
    if (!rounds.length) {
      notify('هنوز دوری برای چاپ نمودار حذفی وجود ندارد.', 'warning');
      return;
    }
    printKnockoutBracket({
      tournament,
      rounds,
      players,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="print-center-title" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 id="print-center-title" className="modal-title">
            <Printer size={20} color="#667eea" />
            مرکز چاپ حرفه‌ای و خروجی PDF (قطع A4)
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <X size={18} />
          </button>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>نام مدرسه / برگزارکننده (سربرگ چاپ)</label>
            <input
              className="input"
              value={tournament.organizer || ''}
              placeholder="مثلاً: دبیرستان شهید بهشتی"
              onChange={(e) => onUpdateTournamentMeta({ organizer: e.target.value })}
            />
          </div>
          <div className="field">
            <label>نام داور / مسئول مسابقه</label>
            <input
              className="input"
              value={tournament.arbiterName || ''}
              placeholder="برای امضای پایین برگه"
              onChange={(e) => onUpdateTournamentMeta({ arbiterName: e.target.value })}
            />
          </div>
          <div className="field">
            <label>نام مدیر آموزشگاه</label>
            <input
              className="input"
              value={tournament.managerName || ''}
              placeholder="برای تأیید و لوح تقدیر"
              onChange={(e) => onUpdateTournamentMeta({ managerName: e.target.value })}
            />
          </div>
        </div>

        <div className="print-options-grid">
          {/* 1. Pairing Sheet */}
          <div className="print-option-card">
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <FileSpreadsheet size={17} color="#667eea" />
                ۱. برگه قرعه‌کشی دور
              </strong>
              <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                جدول رسمی میزها، مهره‌های سفید/سیاه، بازیکن استراحت و ستون امضای داور.
              </p>
              {rounds.length > 0 && (
                <div className="field" style={{ marginBottom: 8 }}>
                  <select
                    className="select"
                    value={activeRound?.number || ''}
                    onChange={(e) => setSelectedRound(Number(e.target.value))}
                  >
                    {rounds.map((r) => (
                      <option key={r.number} value={r.number}>
                        دور {toFa(r.number)} {r.label ? `(${r.label})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="helper-row" style={{ marginBottom: 8 }}>
                <label className="checkbox-row">
                  <input type="checkbox" checked={blankResults} onChange={(e) => setBlankResults(e.target.checked)} />
                  نتایج خالی (ثبت دستی)
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={showSignatures} onChange={(e) => setShowSignatures(e.target.checked)} />
                  ستون امضا
                </label>
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrintPairing} disabled={!rounds.length}>
              <Printer size={15} />
              چاپ / PDF قرعه‌کشی
            </button>
          </div>

          {/* 2. Top-N Winners Poster */}
          <div className="print-option-card">
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Trophy size={17} color="#f59e0b" />
                ۲. پوستر نفرات برتر و سکو
              </strong>
              <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                صفحه شکیل A4 با سکوی قهرمانی اول تا سوم و جدول برگزیدگان برای نصب روی برد مدرسه.
              </p>
              <div className="field" style={{ marginBottom: 8 }}>
                <label>تعداد نفرات برتر</label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, players.length)}
                  className="input"
                  value={topCount}
                  onChange={(e) => setTopCount(Math.max(1, Number(e.target.value) || 3))}
                />
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrintPoster} disabled={!standings.length}>
              <Printer size={15} />
              چاپ پوستر {toFa(topCount)} نفر اول
            </button>
          </div>

          {/* 3. Full Standings */}
          <div className="print-option-card">
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <FileSpreadsheet size={17} color="#10b981" />
                ۳. جدول رده‌بندی نهایی کامل
              </strong>
              <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                گزارش رسمی همه شرکت‌کنندگان به همراه امتیاز، برد/تساوی/باخت و ۴ پوئن‌شکنی اصلی.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrintStandings} disabled={!standings.length}>
              <Printer size={15} />
              چاپ رده‌بندی کامل
            </button>
          </div>

          {/* 4. Certificates */}
          <div className="print-option-card">
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Award size={17} color="#d97706" />
                ۴. لوح تقدیر نفرات برتر (افقی)
              </strong>
              <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                تولید خودکار گواهی‌نامه قهرمانی A4 افقی برای {toFa(topCount)} نفر اول (هر نفر در یک صفحه جدا).
              </p>
            </div>
            <button type="button" className="btn btn-success btn-sm" onClick={handlePrintCertificates} disabled={!standings.length}>
              <Award size={15} />
              چاپ {toFa(topCount)} لوح تقدیر
            </button>
          </div>

          {/* 5. Team Standings */}
          <div className="print-option-card">
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Users size={17} color="#764ba2" />
                ۵. رده‌بندی تیمی / کلاسی
              </strong>
              <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                مجموع امتیاز کلاس‌ها و تیم‌ها همراه با فهرست اعضا و میانگین امتیاز هر تیم.
              </p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrintTeams} disabled={!teamStandings.length}>
              <Printer size={15} />
              چاپ رده‌بندی تیمی
            </button>
          </div>

          {/* 6. Knockout Bracket */}
          {tournament.system === 'knockout' && (
            <div className="print-option-card">
              <div>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <GitBranch size={17} color="#667eea" />
                  ۶. نمودار درختی حذفی (افقی)
                </strong>
                <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  چاپ کامل جدول حذفی از دور اول تا فینال در صفحه A4 افقی.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrintBracket} disabled={!rounds.length}>
                <Printer size={15} />
                چاپ نمودار حذفی
              </button>
            </div>
          )}
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '9px 12px', borderRadius: 10 }}>
          💡 نکته: در پنجره چاپ مرورگر، گزینه <strong>Save as PDF (ذخیره به صورت PDF)</strong> را انتخاب کنید و تیک <strong>Background graphics</strong> را فعال نگه دارید تا رنگ‌ها و مدال‌ها با بالاترین کیفیت خروجی گرفته شوند.
        </div>
      </div>
    </div>
  );
}
