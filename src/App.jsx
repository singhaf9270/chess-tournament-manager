import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Download,
  Moon,
  Printer,
  Redo2,
  RefreshCw,
  Settings,
  Sliders,
  Sun,
  Swords,
  Trophy,
  Undo2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import ConfirmDialog from './components/ConfirmDialog';
import GamesTab from './components/GamesTab';
import PlayersTab from './components/PlayersTab';
import PrintCenterModal from './components/PrintCenterModal';
import RankingTab from './components/RankingTab';
import SettingsTab from './components/SettingsTab';
import TournamentTab from './components/TournamentTab';
import { db } from './utils/db';
import {
  generateKnockoutRound,
  generateRoundRobinRound,
  generateSwissRound,
  getRecommendedRounds,
  getRecommendedTopN,
} from './utils/pairing';
import { getTodayPersianDate, toFa } from './utils/persian';
import {
  DEFAULT_TIEBREAK_ORDER,
  computeStandings,
  computeTeamStandings,
  isGameFinished,
} from './utils/tiebreaks';

const MAX_HISTORY = 15;

function createInitialState() {
  return {
    players: [],
    tournament: {
      name: 'مسابقات شطرنج دانش‌آموزی',
      organizer: '',
      arbiterName: '',
      managerName: '',
      date: getTodayPersianDate(),
      system: 'swiss',
      totalRounds: 5,
      topN: 3,
      byePoints: 1,
      tiebreakOrder: [...DEFAULT_TIEBREAK_ORDER],
    },
    rounds: [],
    settings: {
      darkMode: false,
    },
  };
}

function makePlayerId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App({ pwaUpdate }) {
  const [state, setState] = useState(createInitialState);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('players');
  const [activeRoundNum, setActiveRoundNum] = useState(1);

  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);

  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [printCenter, setPrintCenter] = useState({ open: false, roundNumber: null });

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);

  const saveTimerRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Load persisted state from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    db.loadAppState().then((saved) => {
      if (!active) return;
      if (saved) {
        const base = createInitialState();
        const merged = {
          players: Array.isArray(saved.players) ? saved.players : [],
          tournament: { ...base.tournament, ...(saved.tournament || {}) },
          rounds: Array.isArray(saved.rounds) ? saved.rounds : [],
          settings: { ...base.settings, ...(saved.settings || {}) },
        };
        setState(merged);
        if (merged.rounds.length > 0) {
          setActiveRoundNum(merged.rounds[merged.rounds.length - 1].number);
        }
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply Dark Mode to document root
  useEffect(() => {
    const isDark = Boolean(state.settings?.darkMode);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#171b30' : '#764ba2');
    }
  }, [state.settings?.darkMode]);

  // Debounced auto-save to IndexedDB on every state change
  useEffect(() => {
    if (!loaded) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      db.saveAppState(state);
    }, 220);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, loaded]);

  // Online / Offline & PWA Install listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    setIsStandalone(Boolean(standalone));

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      notify('اپلیکیشن با موفقیت روی دستگاه نصب شد!', 'success');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [notify]);

  // Centralized state mutation with Undo/Redo history
  const commitState = useCallback((updater, recordHistory = true) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (recordHistory) {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [state, ...f.slice(0, MAX_HISTORY - 1)]);
    setState(previous);
    notify('آخرین تغییر بازگردانی شد (Undo).', 'info');
  }, [past, state, notify]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), state]);
    setState(next);
    notify('تغییر مجدداً اعمال شد (Redo).', 'info');
  }, [future, state, notify]);

  // Derived Standings & Team Standings
  const standings = useMemo(
    () => computeStandings(state.players, state.rounds, state.tournament),
    [state.players, state.rounds, state.tournament]
  );

  const teamStandings = useMemo(() => computeTeamStandings(standings), [standings]);

  const finishedGamesCount = useMemo(
    () => state.rounds.reduce((acc, r) => acc + r.games.filter(isGameFinished).length, 0),
    [state.rounds]
  );

  const totalGamesCount = useMemo(
    () => state.rounds.reduce((acc, r) => acc + r.games.length, 0),
    [state.rounds]
  );

  // Player actions
  const handleAddPlayer = (playerData) => {
    commitState((prev) => {
      const nextPlayers = [...prev.players, { id: makePlayerId(), ...playerData }];
      const recRounds = getRecommendedRounds(nextPlayers.length, prev.tournament.system);
      const recTop = getRecommendedTopN(nextPlayers.length).count;
      return {
        ...prev,
        players: nextPlayers,
        tournament:
          prev.rounds.length === 0
            ? { ...prev.tournament, totalRounds: recRounds, topN: recTop }
            : prev.tournament,
      };
    });
  };

  const handleUpdatePlayer = (id, patch) => {
    commitState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleDeletePlayer = (id) => {
    commitState((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== id),
    }));
  };

  const handleBulkAdd = (items) => {
    commitState((prev) => {
      const startSeed = prev.players.length + 1;
      const added = items.map((it, i) => ({
        id: makePlayerId() + '_' + i,
        name: it.name,
        team: it.team || '',
        rating: it.rating || 0,
        seed: startSeed + i,
      }));
      const nextPlayers = [...prev.players, ...added];
      const recRounds = getRecommendedRounds(nextPlayers.length, prev.tournament.system);
      const recTop = getRecommendedTopN(nextPlayers.length).count;
      return {
        ...prev,
        players: nextPlayers,
        tournament:
          prev.rounds.length === 0
            ? { ...prev.tournament, totalRounds: recRounds, topN: recTop }
            : prev.tournament,
      };
    });
  };

  const handleLoadSample = (samples) => {
    commitState((prev) => {
      const existingNames = new Set(prev.players.map((p) => p.name));
      const fresh = samples.filter((s) => !existingNames.has(s.name));
      if (!fresh.length) {
        notify('بازیکنان نمونه قبلاً اضافه شده‌اند.', 'info');
        return prev;
      }
      const startSeed = prev.players.length + 1;
      const added = fresh.map((s, i) => ({
        id: makePlayerId() + '_s' + i,
        name: s.name,
        team: s.team,
        rating: s.rating,
        seed: startSeed + i,
      }));
      const nextPlayers = [...prev.players, ...added];
      const recRounds = getRecommendedRounds(nextPlayers.length, prev.tournament.system);
      const recTop = getRecommendedTopN(nextPlayers.length).count;
      notify(`${toFa(added.length)} دانش‌آموز نمونه اضافه شد.`, 'success');
      return {
        ...prev,
        players: nextPlayers,
        tournament:
          prev.rounds.length === 0
            ? { ...prev.tournament, totalRounds: recRounds, topN: recTop }
            : prev.tournament,
      };
    });
  };

  // Tournament & Round actions
  const handleUpdateTournament = (patch) => {
    commitState((prev) => ({
      ...prev,
      tournament: { ...prev.tournament, ...patch },
    }));
  };

  const requestConfirm = (cfg) => {
    setConfirmState({
      open: true,
      ...cfg,
      onConfirm: () => {
        setConfirmState({ open: false });
        cfg.onConfirm?.();
      },
      onCancel: () => setConfirmState({ open: false }),
    });
  };

  const executeGenerateNextRound = () => {
    const nextNumber = state.rounds.length + 1;
    const recommended = getRecommendedRounds(state.players.length, state.tournament.system);
    try {
      let newGames = [];
      let label = '';

      if (state.tournament.system === 'swiss') {
        newGames = generateSwissRound(state.players, state.rounds, state.tournament);
      } else if (state.tournament.system === 'round-robin') {
        newGames = generateRoundRobinRound(state.players, nextNumber);
      } else if (state.tournament.system === 'knockout') {
        const ko = generateKnockoutRound(state.players, state.rounds, state.tournament);
        newGames = ko.games;
        label = ko.label;
      }

      const newRound = {
        number: nextNumber,
        label,
        createdAt: new Date().toISOString(),
        games: newGames,
      };

      commitState((prev) => ({
        ...prev,
        rounds: [...prev.rounds, newRound],
      }));
      setActiveRoundNum(nextNumber);
      setActiveTab('games');

      if (nextNumber === state.tournament.totalRounds || nextNumber === recommended) {
        notify(
          `قرعه‌کشی دور ${toFa(nextNumber)} انجام شد — توجه: این آخرین دور پیشنهادی/تعیین‌شده مسابقه است!`,
          'warning'
        );
      } else {
        notify(`قرعه‌کشی دور ${toFa(nextNumber)} با موفقیت انجام شد.`, 'success');
      }
    } catch (err) {
      notify(err.message || 'خطا در تولید قرعه‌کشی.', 'error');
    }
  };

  const handleGenerateNextRound = () => {
    if (state.players.length < 2) {
      notify('برای قرعه‌کشی حداقل ۲ بازیکن لازم است.', 'warning');
      return;
    }

    // Check unfinished games in previous round
    if (state.rounds.length > 0) {
      const lastRound = state.rounds[state.rounds.length - 1];
      const unfinished = lastRound.games.filter((g) => !isGameFinished(g)).length;
      if (unfinished > 0) {
        notify(`هنوز نتیجه ${toFa(unfinished)} بازی از دور ${toFa(lastRound.number)} ثبت نشده است!`, 'warning');
        setActiveTab('games');
        setActiveRoundNum(lastRound.number);
        return;
      }
    }

    const recommended = getRecommendedRounds(state.players.length, state.tournament.system);
    const nextNum = state.rounds.length + 1;

    // Warn before exceeding configured or recommended rounds (except knockout which has a strict final)
    if (
      state.tournament.system !== 'knockout' &&
      state.rounds.length > 0 &&
      (state.rounds.length >= state.tournament.totalRounds || state.rounds.length >= recommended)
    ) {
      const rrMsg =
        state.tournament.system === 'round-robin'
          ? `یک دور کامل دوره‌ای (${toFa(recommended)} دور) تکمیل شده است و همه با همه بازی کرده‌اند. در صورت ادامه، دور برگشت با رنگ‌های معکوس شروع می‌شود.`
          : `شما به سقف دورهای پیشنهادی/تعیین‌شده (${toFa(Math.min(state.tournament.totalRounds, recommended))} دور) رسیده‌اید. برگزاری دور اضافی (دور ${toFa(nextNum)}) ممکن است باعث تکراری شدن حریفان شود.`;

      requestConfirm({
        title: 'تذکر پایان دورهای پیشنهادی',
        message: `${rrMsg}\n\nآیا مطمئنید می‌خواهید دور ${toFa(nextNum)} را ایجاد کنید؟`,
        confirmText: `بله، دور ${toFa(nextNum)} ساخته شود`,
        danger: false,
        onConfirm: executeGenerateNextRound,
      });
      return;
    }

    executeGenerateNextRound();
  };

  const handleSetResult = (roundNumber, gameId, result) => {
    commitState((prev) => ({
      ...prev,
      rounds: prev.rounds.map((r) =>
        r.number !== roundNumber
          ? r
          : {
              ...r,
              games: r.games.map((g) => (g.id === gameId ? { ...g, result } : g)),
            }
      ),
    }));
  };

  const handleDeleteLastRound = () => {
    commitState((prev) => {
      const nextRounds = prev.rounds.slice(0, -1);
      setActiveRoundNum(nextRounds.length ? nextRounds[nextRounds.length - 1].number : 1);
      return { ...prev, rounds: nextRounds };
    });
    notify('آخرین دور حذف شد.', 'info');
  };

  const handleClearRounds = () => {
    commitState((prev) => ({ ...prev, rounds: [] }));
    setActiveRoundNum(1);
    notify('تمام دورها پاک شدند.', 'info');
  };

  const handleImportState = (imported) => {
    const base = createInitialState();
    const merged = {
      players: imported.players || [],
      tournament: { ...base.tournament, ...(imported.tournament || {}) },
      rounds: imported.rounds || [],
      settings: state.settings,
    };
    commitState(merged);
    if (merged.rounds.length > 0) {
      setActiveRoundNum(merged.rounds[merged.rounds.length - 1].number);
    }
  };

  const handleResetAll = async () => {
    await db.clearAll();
    const fresh = createInitialState();
    fresh.settings.darkMode = state.settings.darkMode;
    setPast([]);
    setFuture([]);
    setState(fresh);
    setActiveRoundNum(1);
    setActiveTab('players');
    notify('مسابقه جدید با موفقیت ایجاد شد.', 'success');
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const navItems = [
    { id: 'players', label: 'بازیکنان', icon: Users, badge: toFa(state.players.length) },
    { id: 'tournament', label: 'مسابقه', icon: Sliders, badge: null },
    { id: 'games', label: 'بازی‌ها', icon: Swords, badge: state.rounds.length ? `دور ${toFa(state.rounds.length)}` : null },
    { id: 'ranking', label: 'رده‌بندی', icon: Trophy, badge: null },
    { id: 'settings', label: 'تنظیمات', icon: Settings, badge: null },
  ];

  const tabTitles = {
    players: 'مدیریت بازیکنان و تیم‌ها',
    tournament: 'تنظیمات مسابقه و سیستم قرعه‌کشی',
    games: 'جدول بازی‌ها و ثبت نتایج',
    ranking: 'رده‌بندی زنده، نفرات برتر و چاپ',
    settings: 'تنظیمات، پشتیبان‌گیری و نصب اپلیکیشن',
  };

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="منوی اصلی">
        <div className="brand-box">
          <div className="brand-logo">
            <Crown size={24} color="#fde68a" />
          </div>
          <div>
            <div className="brand-title">مدیریت شطرنج</div>
            <div className="brand-sub">مسابقات دانش‌آموزی PWA</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.badge && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setPrintCenter({ open: true, roundNumber: activeRoundNum })}
          >
            <Printer size={16} />
            مرکز چاپ A4 / PDF
          </button>

          {installPrompt && !isStandalone && (
            <button type="button" className="btn btn-success btn-sm" onClick={handleInstallApp}>
              <Download size={15} />
              نصب اپلیکیشن
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        {/* PWA Update Available Banner */}
        {pwaUpdate?.needRefresh && (
          <div className="update-banner" role="alert">
            <span>نسخه جدید برنامه آماده است! برای دریافت آخرین امکانات به‌روزرسانی کنید.</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => pwaUpdate.updateServiceWorker(true)}>
              <RefreshCw size={14} />
              به‌روزرسانی
            </button>
          </div>
        )}

        {/* Top Bar */}
        <header className="topbar">
          <div className="topbar-title-wrap">
            <h1 className="topbar-title">{state.tournament.name || tabTitles[activeTab]}</h1>
            <span className={`status-pill hide-mobile ${isOnline ? '' : 'offline'}`}>
              {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
              {isOnline ? 'آماده آفلاین' : 'حالت آفلاین'}
            </span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              title="بازگشت (Undo)"
              disabled={past.length === 0}
              onClick={handleUndo}
              aria-label="بازگشت آخرین تغییر"
            >
              <Undo2 size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="انجام مجدد (Redo)"
              disabled={future.length === 0}
              onClick={handleRedo}
              aria-label="انجام مجدد تغییر"
            >
              <Redo2 size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="مرکز چاپ A4 و PDF"
              onClick={() => setPrintCenter({ open: true, roundNumber: activeRoundNum })}
              aria-label="مرکز چاپ"
            >
              <Printer size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title={state.settings.darkMode ? 'حالت روشن' : 'حالت تاریک'}
              onClick={() =>
                commitState(
                  (prev) => ({
                    ...prev,
                    settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                  }),
                  false
                )
              }
              aria-label="تغییر تم"
            >
              {state.settings.darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className="page-content">
          {/* Quick Overview Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">
                <Users size={20} />
              </div>
              <div>
                <div className="stat-val">{toFa(state.players.length)}</div>
                <div className="stat-label">شرکت‌کنندگان</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Swords size={20} />
              </div>
              <div>
                <div className="stat-val">
                  {toFa(state.rounds.length)} / {toFa(state.tournament.totalRounds)}
                </div>
                <div className="stat-label">دورهای برگزارشده</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Sliders size={20} />
              </div>
              <div>
                <div className="stat-val">
                  {toFa(finishedGamesCount)} / {toFa(totalGamesCount)}
                </div>
                <div className="stat-label">نتایج ثبت‌شده</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Trophy size={20} />
              </div>
              <div>
                <div className="stat-val" style={{ fontSize: '1.02rem' }}>
                  {standings[0]?.player?.name || '—'}
                </div>
                <div className="stat-label">صدرنشین فعلی</div>
              </div>
            </div>
          </div>

          {/* Active Tab Screen */}
          {activeTab === 'players' && (
            <PlayersTab
              players={state.players}
              standings={standings}
              onAddPlayer={handleAddPlayer}
              onUpdatePlayer={handleUpdatePlayer}
              onDeletePlayer={handleDeletePlayer}
              onBulkAdd={handleBulkAdd}
              onLoadSample={handleLoadSample}
              requestConfirm={requestConfirm}
              notify={notify}
            />
          )}

          {activeTab === 'tournament' && (
            <TournamentTab
              tournament={state.tournament}
              players={state.players}
              rounds={state.rounds}
              onUpdateTournament={handleUpdateTournament}
              onGenerateNextRound={handleGenerateNextRound}
              onDeleteLastRound={handleDeleteLastRound}
              onClearRounds={handleClearRounds}
              requestConfirm={requestConfirm}
              notify={notify}
            />
          )}

          {activeTab === 'games' && (
            <GamesTab
              tournament={state.tournament}
              players={state.players}
              rounds={state.rounds}
              standings={standings}
              activeRoundNum={activeRoundNum}
              setActiveRoundNum={setActiveRoundNum}
              onSetResult={handleSetResult}
              onGenerateNextRound={handleGenerateNextRound}
              onOpenPrintCenter={(rn) => setPrintCenter({ open: true, roundNumber: rn || activeRoundNum })}
              onGoToRanking={() => setActiveTab('ranking')}
            />
          )}

          {activeTab === 'ranking' && (
            <RankingTab
              tournament={state.tournament}
              standings={standings}
              teamStandings={teamStandings}
              roundsCount={state.rounds.length}
              onOpenPrintCenter={() => setPrintCenter({ open: true, roundNumber: activeRoundNum })}
              notify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              state={state}
              darkMode={state.settings.darkMode}
              onToggleDarkMode={() =>
                commitState(
                  (prev) => ({
                    ...prev,
                    settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                  }),
                  false
                )
              }
              onImportState={handleImportState}
              onResetAll={handleResetAll}
              onOpenPrintCenter={() => setPrintCenter({ open: true, roundNumber: activeRoundNum })}
              installPrompt={installPrompt}
              onInstallApp={handleInstallApp}
              isStandalone={isStandalone}
              requestConfirm={requestConfirm}
              notify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="ناوبری موبایل">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ConfirmDialog {...confirmState} />

      <PrintCenterModal
        open={printCenter.open}
        onClose={() => setPrintCenter({ open: false, roundNumber: null })}
        tournament={state.tournament}
        onUpdateTournamentMeta={(patch) => handleUpdateTournament(patch)}
        players={state.players}
        rounds={state.rounds}
        standings={standings}
        teamStandings={teamStandings}
        defaultRoundNumber={printCenter.roundNumber}
        notify={notify}
      />

      {/* Toast Notifications */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
