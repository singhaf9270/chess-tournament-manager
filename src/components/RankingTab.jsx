import React, { useState } from 'react';
import { Award, Download, Medal, Printer, Trophy, Users } from 'lucide-react';
import { exportStandingsCSV, formatScore, formatTiebreak, toFa } from '../utils/persian';
import {
  printCertificates,
  printStandingsReport,
  printTeamStandings,
  printTopWinnersPoster,
} from '../utils/printEngine';
import { TIEBREAK_DESCRIPTIONS, TIEBREAK_LABELS, TIEBREAK_SHORT } from '../utils/tiebreaks';
import HelpTip from './HelpTip';

export default function RankingTab({
  tournament,
  standings,
  teamStandings,
  roundsCount,
  onOpenPrintCenter,
  notify,
}) {
  const [subTab, setSubTab] = useState('individual');
  const topN = Number(tournament.topN || 3);
  const visibleTB = tournament.tiebreakOrder.slice(0, 4);

  if (standings.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-icon">
            <Trophy size={28} />
          </div>
          <strong>جدول رده‌بندی خالی است</strong>
          <span style={{ fontSize: '0.88rem' }}>
            با افزودن بازیکنان و ثبت نتایج بازی‌ها، رده‌بندی و پوئن‌شکنی‌ها به‌صورت زنده محاسبه می‌شوند.
          </span>
        </div>
      </div>
    );
  }

  const topThree = standings.slice(0, 3);

  return (
    <>
      {/* Quick Print & Export Action Bar */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${subTab === 'individual' ? 'active' : ''}`}
              onClick={() => setSubTab('individual')}
            >
              <Trophy size={14} style={{ verticalAlign: 'middle', marginLeft: 5 }} />
              رده‌بندی انفرادی ({toFa(standings.length)})
            </button>
            <button
              type="button"
              className={`seg-btn ${subTab === 'teams' ? 'active' : ''}`}
              onClick={() => setSubTab('teams')}
            >
              <Users size={14} style={{ verticalAlign: 'middle', marginLeft: 5 }} />
              رده‌بندی تیمی / کلاسی ({toFa(teamStandings.length)})
            </button>
          </div>

          <div className="helper-row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                printTopWinnersPoster({
                  tournament,
                  standings,
                  topCount: topN,
                  arbiterName: tournament.arbiterName || '',
                  managerName: tournament.managerName || '',
                })
              }
            >
              <Trophy size={15} />
              چاپ نفرات برتر ({toFa(topN)} نفر)
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() =>
                printCertificates({
                  tournament,
                  standings,
                  topCount: Math.min(topN, 3),
                  arbiterName: tournament.arbiterName || '',
                  managerName: tournament.managerName || '',
                })
              }
            >
              <Award size={15} />
              چاپ لوح تقدیر
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (subTab === 'teams' && teamStandings.length) {
                  printTeamStandings({
                    tournament,
                    teams: teamStandings,
                    arbiterName: tournament.arbiterName || '',
                    managerName: tournament.managerName || '',
                  });
                } else {
                  printStandingsReport({
                    tournament,
                    standings,
                    roundsCount,
                    arbiterName: tournament.arbiterName || '',
                    managerName: tournament.managerName || '',
                  });
                }
              }}
            >
              <Printer size={15} />
              چاپ جدول کامل
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                exportStandingsCSV(standings, tournament.name, tournament.tiebreakOrder, TIEBREAK_LABELS);
                notify('فایل اکسل (CSV) جدول رده‌بندی دانلود شد.', 'success');
              }}
            >
              <Download size={15} />
              خروجی CSV
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPrintCenter()}>
              سایر چاپ‌ها...
            </button>
          </div>
        </div>
      </div>

      {/* Top 3 Live Podium Cards */}
      {subTab === 'individual' && topThree.length > 0 && (
        <div className="podium-preview">
          {topThree.map((item, idx) => {
            const cls = idx === 0 ? 'first' : idx === 1 ? 'second' : 'third';
            const titles = ['🥇 مقام اول', '🥈 مقام دوم', '🥉 مقام سوم'];
            return (
              <div key={item.player.id} className={`podium-mini ${cls}`}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                  {titles[idx]}
                </div>
                <div style={{ fontSize: '1.08rem', fontWeight: 900, margin: '6px 0 3px' }}>
                  {item.player.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                  {item.player.team || 'بازیکن آزاد'}
                </div>
                <span className="chip primary">
                  امتیاز: {formatScore(item.score)} • BH: {formatTiebreak(item.buchholz)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Individual Standings Table */}
      {subTab === 'individual' ? (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Medal size={19} color="#f59e0b" />
              جدول رده‌بندی زنده
              <HelpTip
                title="نحوه رتبه‌بندی جدول"
                text="رتبه‌بندی ابتدا بر اساس امتیاز کل و در صورت تساوی امتیاز بر اساس ترتیب پوئن‌شکنی‌های تنظیم‌شده در تب «مسابقه» (مطابق قوانین فیده) انجام می‌شود.\nدر سیستم حذفی، بازیکنانی که به مراحل بالاتر رسیده‌اند (قهرمان، نایب‌قهرمان و نیمه‌نهایی) در صدر قرار می‌گیرند."
              />
            </h2>
            <span className="chip gold">انتخاب خودکار {toFa(topN)} نفر برتر</span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>رتبه</th>
                  <th className="right">بازیکن</th>
                  <th>تیم / کلاس</th>
                  <th>بازی</th>
                  <th>برد</th>
                  <th>تساوی</th>
                  <th>باخت</th>
                  <th>امتیاز</th>
                  {visibleTB.map((tb) => (
                    <th key={tb}>
                      {TIEBREAK_SHORT[tb] || tb}
                      <HelpTip
                        title={TIEBREAK_LABELS[tb] || tb}
                        text={TIEBREAK_DESCRIPTIONS[tb] || ''}
                        size={13}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {standings.map((row) => {
                  const circleCls =
                    row.rank === 1 ? 'r1' : row.rank === 2 ? 'r2' : row.rank === 3 ? 'r3' : '';
                  return (
                    <tr key={row.player.id} className={row.rank <= topN ? 'row-top' : ''}>
                      <td>
                        <span className={`rank-circle ${circleCls}`}>{toFa(row.rank)}</span>
                      </td>
                      <td className="right">
                        <strong>{row.player.name}</strong>
                        {row.rank <= topN && (
                          <span className="chip gold" style={{ marginRight: 6, fontSize: '0.68rem' }}>
                            برتر
                          </span>
                        )}
                      </td>
                      <td>{row.player.team || '—'}</td>
                      <td>{toFa(row.played)}</td>
                      <td>{toFa(row.wins)}</td>
                      <td>{toFa(row.draws)}</td>
                      <td>{toFa(row.losses)}</td>
                      <td>
                        <strong style={{ color: 'var(--primary)', fontSize: '1rem' }}>
                          {formatScore(row.score)}
                        </strong>
                      </td>
                      {visibleTB.map((tb) => (
                        <td key={tb}>{formatTiebreak(row[tb])}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Team Standings Table */
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Users size={19} color="#667eea" />
              رده‌بندی تیم‌ها و کلاس‌ها
              <HelpTip
                title="نحوه محاسبه رده‌بندی تیمی"
                text="مجموع امتیاز کل اعضای هر کلاس یا تیم با هم جمع می‌شود. در صورت مساوی بودن مجموع امتیاز، مجموع بوخهولتز، سپس تعداد بردها و میانگین امتیاز تیم تعیین‌کننده است."
              />
            </h2>
          </div>

          {teamStandings.length === 0 ? (
            <div className="empty-state">
              <strong>هیچ نام تیم یا کلاسی ثبت نشده است</strong>
              <span style={{ fontSize: '0.86rem' }}>
                در تب «بازیکنان» برای دانش‌آموزان نام کلاس یا تیم وارد کنید تا رده‌بندی تیمی خودکار محاسبه شود.
              </span>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>رتبه</th>
                    <th className="right">نام تیم / کلاس</th>
                    <th>اعضا</th>
                    <th>کل بردها</th>
                    <th>میانگین امتیاز</th>
                    <th>مجموع امتیاز</th>
                    <th>مجموع BH</th>
                  </tr>
                </thead>
                <tbody>
                  {teamStandings.map((t) => (
                    <tr key={t.team} className={t.rank <= 3 ? 'row-top' : ''}>
                      <td>
                        <span className={`rank-circle ${t.rank <= 3 ? `r${t.rank}` : ''}`}>
                          {toFa(t.rank)}
                        </span>
                      </td>
                      <td className="right">
                        <strong>{t.team}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {t.members.map((m) => `${m.player.name} (${formatScore(m.score)})`).join(' ، ')}
                        </div>
                      </td>
                      <td>{toFa(t.members.length)} نفر</td>
                      <td>{toFa(t.totalWins)}</td>
                      <td>{formatTiebreak(t.avgScore)}</td>
                      <td>
                        <strong style={{ color: 'var(--primary)', fontSize: '1rem' }}>
                          {formatScore(t.totalScore)}
                        </strong>
                      </td>
                      <td>{formatTiebreak(t.totalBuchholz)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
