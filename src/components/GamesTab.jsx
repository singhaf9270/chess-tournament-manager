import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  GitBranch,
  LayoutGrid,
  Play,
  Printer,
  RotateCcw,
  Search,
  Swords,
  Trophy,
} from 'lucide-react';
import { buildKnockoutBracketModel, getRecommendedRounds } from '../utils/pairing';
import { formatScore, toFa } from '../utils/persian';
import { printKnockoutBracket, printPairingSheet } from '../utils/printEngine';
import { getResultPoints, isGameFinished } from '../utils/tiebreaks';
import HelpTip from './HelpTip';

const RESULT_OPTIONS = [
  { value: '1-0', label: '۱ - ۰ (سفید)' },
  { value: '0.5-0.5', label: '½ - ½ (مساوی)' },
  { value: '0-1', label: '۰ - ۱ (سیاه)' },
  { value: '1-0F', label: 'فنی سفید' },
  { value: '0-1F', label: 'فنی سیاه' },
];

export default function GamesTab({
  tournament,
  players,
  rounds,
  standings,
  activeRoundNum,
  setActiveRoundNum,
  onSetResult,
  onGenerateNextRound,
  onOpenPrintCenter,
  onGoToRanking,
}) {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState(tournament.system === 'knockout' ? 'bracket' : 'cards');

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const scoreMap = useMemo(() => new Map(standings.map((s) => [s.player.id, s.score])), [standings]);

  const bracketModel = useMemo(
    () => (tournament.system === 'knockout' ? buildKnockoutBracketModel(players, rounds, tournament) : null),
    [players, rounds, tournament]
  );

  const recommendedRounds = getRecommendedRounds(players.length, tournament.system);
  const currentRound =
    rounds.find((r) => r.number === activeRoundNum) || rounds[rounds.length - 1] || null;
  const currentIndex = currentRound ? rounds.findIndex((r) => r.number === currentRound.number) : -1;

  const filteredGames = useMemo(() => {
    if (!currentRound) return [];
    const q = search.trim().toLowerCase();
    if (!q) return currentRound.games;
    return currentRound.games.filter((g) => {
      const w = playerMap.get(g.whiteId);
      const b = g.blackId ? playerMap.get(g.blackId) : null;
      return (
        String(g.board).includes(q) ||
        (w?.name || '').toLowerCase().includes(q) ||
        (b?.name || '').toLowerCase().includes(q)
      );
    });
  }, [currentRound, search, playerMap]);

  if (rounds.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-icon">
            <Swords size={28} />
          </div>
          <strong>هنوز هیچ دوری قرعه‌کشی نشده است</strong>
          <span style={{ fontSize: '0.88rem', maxWidth: 420 }}>
            پس از افزودن بازیکنان، دکمه زیر را بزنید تا دور اول به‌صورت خودکار قرعه‌کشی شود.
          </span>
          <button
            type="button"
            className="btn btn-primary"
            disabled={players.length < 2}
            onClick={onGenerateNextRound}
          >
            <Play size={16} />
            قرعه‌کشی دور اول
          </button>
        </div>
      </div>
    );
  }

  const totalGames = currentRound.games.length;
  const finishedGames = currentRound.games.filter(isGameFinished).length;
  const allFinished = totalGames > 0 && finishedGames === totalGames;

  const isKnockoutFinished = Boolean(tournament.system === 'knockout' && bracketModel?.champion);
  const reachedConfigured = rounds.length >= tournament.totalRounds;
  const reachedRecommended = rounds.length >= recommendedRounds;
  const showRoundLimitBanner = isKnockoutFinished || reachedConfigured || reachedRecommended;

  const quickPrintCurrentRound = (blank = false) => {
    printPairingSheet({
      tournament,
      round: currentRound,
      players,
      standings,
      blankResults: blank,
      showSignatures: true,
      arbiterName: tournament.arbiterName || '',
      managerName: tournament.managerName || '',
    });
  };

  return (
    <>
      {/* Round-Limit / Tournament Completion Notice */}
      {showRoundLimitBanner && (
        <div className={`notice-banner ${allFinished || isKnockoutFinished ? 'success' : 'warning'}`}>
          <div className="notice-content">
            {allFinished || isKnockoutFinished ? (
              <CheckCircle2 size={21} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <AlertTriangle size={21} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <div className="notice-title">
                {isKnockoutFinished
                  ? `🏆 قهرمان مسابقه حذفی مشخص شد: ${bracketModel.champion.name}`
                  : reachedConfigured && allFinished
                  ? `🎉 دورهای تعیین‌شده مسابقه (${toFa(tournament.totalRounds)} دور) به پایان رسید!`
                  : `تذکر: به تعداد دور پیشنهادی (${toFa(recommendedRounds)} دور) رسیده‌اید`}
              </div>
              <div>
                {isKnockoutFinished
                  ? 'مسابقه تکمیل شده است! اکنون می‌توانید نمودار حذفی، پوستر نفرات برتر و لوح تقدیر را چاپ کنید.'
                  : allFinished
                  ? 'نتایج تمام میزها ثبت شده است. برای مشاهده رتبه‌های نهایی و چاپ لوح تقدیر و پوستر قهرمانان آماده هستید.'
                  : `دور ${toFa(rounds.length)} آخرین دور پیشنهادی برای ${toFa(players.length)} بازیکن است. پس از ثبت نتایج این دور، می‌توانید مسابقه را پایان دهید.`}
              </div>
            </div>
          </div>

          <div className="helper-row">
            <button type="button" className="btn btn-primary btn-sm" onClick={onGoToRanking}>
              <Trophy size={14} />
              جدول رده‌بندی نهایی
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => onOpenPrintCenter(currentRound.number)}
            >
              <Award size={14} />
              چاپ نفرات برتر و لوح
            </button>
          </div>
        </div>
      )}

      {/* Round Navigation & Print Bar */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 className="card-title">
              <Swords size={19} color="#667eea" />
              دور {toFa(currentRound.number)}
              {currentRound.label ? ` — ${currentRound.label}` : ''}
              <HelpTip
                title="ثبت نتایج و نتایج فنی"
                text="• «۱ - ۰ (سفید)»: برد بازیکن مهره سفید.\n• «½ - ½ (مساوی)»: تساوی (هر نفر نیم‌امتیاز).\n• «۰ - ۱ (سیاه)»: برد بازیکن مهره سیاه.\n• «فنی سفید / فنی سیاه»: زمانی استفاده می‌شود که یکی از بازیکنان غایب باشد یا بازی را بدون بازی کردن واگذار کند (امتیاز ثبت می‌شود اما در ریتینگ و تعداد برد واقعی روی تخته لحاظ نمی‌گردد)."
              />
            </h2>
            <span className={`chip ${allFinished ? 'primary' : 'gold'}`}>
              ثبت‌شده: {toFa(finishedGames)} از {toFa(totalGames)}
            </span>
          </div>

          <div className="helper-row">
            {tournament.system === 'knockout' && (
              <div className="segmented">
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'bracket' ? 'active' : ''}`}
                  onClick={() => setViewMode('bracket')}
                >
                  <GitBranch size={14} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                  نمودار حذفی
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'cards' ? 'active' : ''}`}
                  onClick={() => setViewMode('cards')}
                >
                  <LayoutGrid size={14} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                  کارت میزها
                </button>
              </div>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => quickPrintCurrentRound(true)}
              title="چاپ برگه قرعه‌کشی خالی برای میز داور"
            >
              <Printer size={15} />
              چاپ برگه قرعه‌کشی
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenPrintCenter(currentRound.number)}
            >
              تنظیمات چاپ
            </button>
            {!isKnockoutFinished && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onGenerateNextRound}>
                <Play size={14} />
                قرعه‌کشی دور بعد
              </button>
            )}
          </div>
        </div>

        {/* Round Pills & Prev/Next */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div className="helper-row">
            <button
              type="button"
              className="icon-btn"
              disabled={currentIndex <= 0}
              onClick={() => setActiveRoundNum(rounds[currentIndex - 1].number)}
              aria-label="دور قبلی"
            >
              <ChevronRight size={18} />
            </button>

            <div className="round-pills">
              {rounds.map((r) => (
                <button
                  key={r.number}
                  type="button"
                  className={`round-pill ${r.number === currentRound.number ? 'active' : ''}`}
                  onClick={() => setActiveRoundNum(r.number)}
                >
                  دور {toFa(r.number)}
                  {r.label ? ` (${r.label})` : ''}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="icon-btn"
              disabled={currentIndex >= rounds.length - 1}
              onClick={() => setActiveRoundNum(rounds[currentIndex + 1].number)}
              aria-label="دور بعدی"
            >
              <ChevronLeft size={18} />
            </button>
          </div>

          {viewMode !== 'bracket' && (
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  right: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                style={{ paddingRight: 34, minWidth: 180 }}
                placeholder="فیلتر میز یا بازیکن..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Upgraded True Binary-Tree Knockout Bracket View */}
      {tournament.system === 'knockout' && viewMode === 'bracket' && bracketModel ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <GitBranch size={18} color="#667eea" />
              نمودار درختی مسابقات حذفی (جدول {toFa(bracketModel.bracketSize)} نفری)
              <HelpTip
                title="کار با نمودار حذفی"
                text="این نمودار از راست به چپ مراحل مسابقه را تا فینال و قهرمان نمایش می‌دهد.\n\nمی‌توانید برنده هر بازی را مستقیم از دکمه‌های زیر همان کارت انتخاب کنید یا پس از پایان هر مرحله، دکمه «قرعه‌کشی دور بعد» را بزنید تا برندگان با تعادل رنگ مهره به مرحله بعد صعود کنند."
              />
            </h3>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                printKnockoutBracket({
                  tournament,
                  rounds,
                  players,
                  arbiterName: tournament.arbiterName || '',
                  managerName: tournament.managerName || '',
                })
              }
            >
              <Printer size={15} />
              چاپ نمودار درختی (A4 افقی)
            </button>
          </div>

          <div className="ktree-scroll">
            <div className="ktree-board">
              {bracketModel.columns.map((col, colIdx) => {
                const hasPrev = colIdx > 0;
                const isFinalCol = colIdx === bracketModel.columns.length - 1;

                return (
                  <div
                    key={col.stageIndex}
                    className={`ktree-col ${hasPrev ? 'has-prev' : ''} has-next`}
                  >
                    <div className={`ktree-col-head ${col.isGenerated ? '' : 'future'}`}>
                      {col.label}
                    </div>
                    <div className="ktree-col-body">
                      {col.matches.map((m, idx) => {
                        const pairCls = isFinalCol ? '' : idx % 2 === 0 ? 'pair-top' : 'pair-bottom';
                        const canQuickPick = !m.isFuture && !m.isBye && m.gameId;

                        return (
                          <div key={m.key} className={`ktree-slot ${pairCls}`}>
                            <div className={`ktree-match ${m.isFuture ? 'future' : ''}`}>
                              <span className="ktree-match-badge">میز {toFa(m.board)}</span>

                              {/* Top Side (White) */}
                              <div
                                className={`ktree-row ${m.top.isWinner ? 'winner' : ''} ${
                                  m.top.isPlaceholder ? 'placeholder' : ''
                                }`}
                              >
                                <div className="ktree-player-info">
                                  {m.top.color === 'W' && <span className="piece-dot w" />}
                                  <span className="ktree-player-name" title={m.top.label}>
                                    {m.top.label}
                                  </span>
                                </div>
                                <span className="ktree-score-pill">
                                  {m.top.score !== null ? formatScore(m.top.score) : m.top.isWinner ? '✓' : '—'}
                                </span>
                              </div>

                              {/* Bottom Side (Black / Bye) */}
                              <div
                                className={`ktree-row ${m.bottom.isWinner ? 'winner' : ''} ${
                                  m.bottom.isPlaceholder || m.isBye ? 'placeholder' : ''
                                }`}
                              >
                                <div className="ktree-player-info">
                                  {m.bottom.color === 'B' && <span className="piece-dot b" />}
                                  <span className="ktree-player-name" title={m.bottom.label}>
                                    {m.bottom.label}
                                  </span>
                                </div>
                                <span className="ktree-score-pill">
                                  {m.bottom.score !== null ? formatScore(m.bottom.score) : '—'}
                                </span>
                              </div>

                              {/* Quick result buttons directly inside active bracket match */}
                              {canQuickPick && (
                                <div className="ktree-quick-actions">
                                  <button
                                    type="button"
                                    className="ktree-quick-btn"
                                    onClick={() => onSetResult(m.roundNumber, m.gameId, '1-0')}
                                    style={
                                      m.result === '1-0'
                                        ? { background: '#10b981', color: '#fff', borderColor: '#10b981' }
                                        : undefined
                                    }
                                  >
                                    برد سفید
                                  </button>
                                  <button
                                    type="button"
                                    className="ktree-quick-btn"
                                    onClick={() => onSetResult(m.roundNumber, m.gameId, '0-1')}
                                    style={
                                      m.result === '0-1'
                                        ? { background: '#10b981', color: '#fff', borderColor: '#10b981' }
                                        : undefined
                                    }
                                  >
                                    برد سیاه
                                  </button>
                                  {m.result !== 'PENDING' && (
                                    <button
                                      type="button"
                                      className="ktree-quick-btn"
                                      style={{ flex: '0 0 auto', padding: '4px 7px' }}
                                      title="پاک کردن نتیجه"
                                      onClick={() => onSetResult(m.roundNumber, m.gameId, 'PENDING')}
                                    >
                                      <RotateCcw size={12} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Champion Final Column */}
              <div className="ktree-champ-col">
                <div className="ktree-col-head champ">قهرمان</div>
                <div className="ktree-col-body">
                  <div className="ktree-slot" style={{ paddingRight: 18, paddingLeft: 4 }}>
                    <div className="ktree-champ-card">
                      <Crown size={32} color="#f59e0b" />
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#b45309', marginTop: 6 }}>
                        قهرمان مسابقات
                      </div>
                      <div style={{ fontSize: '1.08rem', fontWeight: 900, marginTop: 5 }}>
                        {bracketModel.champion ? bracketModel.champion.name : 'در انتظار فینال'}
                      </div>
                      {bracketModel.champion?.team && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                          {bracketModel.champion.team}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Game Pairing Cards */
        <div className="games-grid">
          {filteredGames.map((g) => {
            const white = playerMap.get(g.whiteId);
            const black = g.blackId ? playerMap.get(g.blackId) : null;
            const isBye = g.result === 'BYE' || !black;
            const [wPts, bPts] = getResultPoints(g.result, tournament.byePoints, tournament.system);
            const finished = isGameFinished(g);
            const byePtsDisplay = tournament.system === 'knockout' ? 1 : tournament.byePoints;

            return (
              <div key={g.id} className={`game-card ${finished ? 'finished' : ''}`}>
                <div className="game-card-top">
                  <span>میز {toFa(g.board)}</span>
                  <div className="helper-row">
                    {isBye ? (
                      <span className="chip gold">
                        استراحت (Bye) • {formatScore(byePtsDisplay)} امتیاز
                        <HelpTip
                          title="استراحت (Bye)"
                          text="این بازیکن به دلیل فرد بودن تعداد شرکت‌کنندگان در این دور حریف ندارد و امتیاز استراحت دریافت می‌کند."
                          size={12}
                        />
                      </span>
                    ) : finished ? (
                      <>
                        <span className="chip primary">ثبت شد</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '2px 6px' }}
                          title="پاک کردن نتیجه"
                          onClick={() => onSetResult(currentRound.number, g.id, 'PENDING')}
                        >
                          <RotateCcw size={13} />
                        </button>
                      </>
                    ) : (
                      <span className="chip">در انتظار نتیجه</span>
                    )}
                  </div>
                </div>

                {isBye ? (
                  <div className="side-box winner">
                    <div className="side-color">بازیکن دارای استراحت</div>
                    <div className="side-name">{white?.name || '---'}</div>
                    <div className="side-meta">
                      {white?.team ? `${white.team} • ` : ''}امتیاز فعلی: {formatScore(scoreMap.get(g.whiteId) || 0)}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="matchup">
                      <div className={`side-box ${wPts === 1 ? 'winner' : ''}`}>
                        <div className="side-color">
                          <span className="piece-dot w" />
                          سفید
                        </div>
                        <div className="side-name" title={white?.name}>
                          {white?.name || '---'}
                        </div>
                        <div className="side-meta">
                          {white?.team ? `${white.team} • ` : ''}امتیاز: {formatScore(scoreMap.get(g.whiteId) || 0)}
                        </div>
                      </div>

                      <div className="vs-badge">VS</div>

                      <div className={`side-box ${bPts === 1 ? 'winner' : ''}`}>
                        <div className="side-color">
                          <span className="piece-dot b" />
                          سیاه
                        </div>
                        <div className="side-name" title={black?.name}>
                          {black?.name || '---'}
                        </div>
                        <div className="side-meta">
                          {black?.team ? `${black.team} • ` : ''}امتیاز: {formatScore(scoreMap.get(g.blackId) || 0)}
                        </div>
                      </div>
                    </div>

                    <div className="result-actions">
                      {RESULT_OPTIONS.filter((opt) =>
                        tournament.system === 'knockout' ? opt.value !== '0.5-0.5' : true
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`res-btn ${g.result === opt.value ? 'active' : ''}`}
                          onClick={() => onSetResult(currentRound.number, g.id, opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
