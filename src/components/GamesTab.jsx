import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  LayoutGrid,
  Play,
  Printer,
  RotateCcw,
  Search,
  Swords,
} from 'lucide-react';
import { formatScore, toFa } from '../utils/persian';
import { printKnockoutBracket, printPairingSheet } from '../utils/printEngine';
import { getResultPoints, isGameFinished } from '../utils/tiebreaks';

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
}) {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState(tournament.system === 'knockout' ? 'bracket' : 'cards');

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const scoreMap = useMemo(() => new Map(standings.map((s) => [s.player.id, s.score])), [standings]);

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
      {/* Round Navigation & Print Bar */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 className="card-title">
              <Swords size={19} color="#667eea" />
              دور {toFa(currentRound.number)}
              {currentRound.label ? ` — ${currentRound.label}` : ''}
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
                  className={`seg-btn ${viewMode === 'cards' ? 'active' : ''}`}
                  onClick={() => setViewMode('cards')}
                >
                  <LayoutGrid size={14} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                  ثبت نتایج
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'bracket' ? 'active' : ''}`}
                  onClick={() => setViewMode('bracket')}
                >
                  <GitBranch size={14} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                  نمودار حذفی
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
            <button type="button" className="btn btn-primary btn-sm" onClick={onGenerateNextRound}>
              <Play size={14} />
              قرعه‌کشی دور بعد
            </button>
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

      {/* Knockout Bracket View */}
      {tournament.system === 'knockout' && viewMode === 'bracket' ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <GitBranch size={18} color="#667eea" />
              نمودار درختی مسابقات حذفی
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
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
              چاپ نمودار حذفی (A4 افقی)
            </button>
          </div>

          <div className="bracket-scroll">
            <div className="bracket-board">
              {rounds.map((r) => (
                <div key={r.number} className="bracket-column">
                  <div className="bracket-col-header">
                    {r.label || `دور ${toFa(r.number)}`}
                  </div>
                  <div className="bracket-col-matches">
                    {r.games.map((g) => {
                      const w = playerMap.get(g.whiteId);
                      const b = g.blackId ? playerMap.get(g.blackId) : null;
                      const [wPts, bPts] = getResultPoints(g.result, tournament.byePoints);
                      const wWin = g.result === 'BYE' || (wPts !== null && wPts > bPts);
                      const bWin = b && wPts !== null && bPts > wPts;

                      return (
                        <div key={g.id} className="bracket-node">
                          <div className={`bracket-player-row ${wWin ? 'winner' : ''}`}>
                            <span>{w?.name || '---'}</span>
                            <strong>{wPts !== null ? formatScore(wPts) : '—'}</strong>
                          </div>
                          <div className={`bracket-player-row ${bWin ? 'winner' : ''}`}>
                            <span>{b ? b.name : 'استراحت (Bye)'}</span>
                            <strong>{b && bPts !== null ? formatScore(bPts) : '—'}</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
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
            const [wPts, bPts] = getResultPoints(g.result, tournament.byePoints);
            const finished = isGameFinished(g);

            return (
              <div key={g.id} className={`game-card ${finished ? 'finished' : ''}`}>
                <div className="game-card-top">
                  <span>میز {toFa(g.board)}</span>
                  <div className="helper-row">
                    {isBye ? (
                      <span className="chip gold">استراحت (Bye) • {formatScore(tournament.byePoints)} امتیاز</span>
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
                      {RESULT_OPTIONS.map((opt) => (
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
