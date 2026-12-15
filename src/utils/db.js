const DB_NAME = 'ChessTournamentPWA_DB';
const DB_VERSION = 1;
const STORES = ['players', 'tournaments', 'games', 'rounds', 'settings'];
const LS_KEY = 'chess_tournament_pwa_backup_v1';

class TournamentDB {
  constructor() {
    this.db = null;
    this.useFallback = false;
  }

  async init() {
    if (this.db) return this.db;
    if (typeof indexedDB === 'undefined') {
      this.useFallback = true;
      return null;
    }

    return new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          STORES.forEach((storeName) => {
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
            }
          });
        };

        request.onsuccess = (event) => {
          this.db = event.target.result;
          resolve(this.db);
        };

        request.onerror = () => {
          this.useFallback = true;
          resolve(null);
        };
      } catch {
        this.useFallback = true;
        resolve(null);
      }
    });
  }

  async getAll(storeName) {
    await this.init();
    if (this.useFallback || !this.db) {
      const data = this._readLS();
      return data[storeName] || [];
    }
    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async replaceStore(storeName, items) {
    await this.init();
    if (this.useFallback || !this.db) {
      const data = this._readLS();
      data[storeName] = items;
      this._writeLS(data);
      return;
    }
    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async saveAppState(state) {
    const snapshot = {
      players: state.players || [],
      tournaments: [
        {
          id: 'active',
          ...state.tournament,
        },
      ],
      rounds: (state.rounds || []).map((r) => ({
        id: r.number,
        number: r.number,
        createdAt: r.createdAt || new Date().toISOString(),
        label: r.label || '',
      })),
      games: (state.rounds || []).flatMap((r) =>
        (r.games || []).map((g) => ({
          ...g,
          roundNumber: r.number,
        }))
      ),
      settings: [
        {
          id: 'app_settings',
          darkMode: Boolean(state.settings?.darkMode),
          updatedAt: new Date().toISOString(),
        },
      ],
    };

    // Always mirror to localStorage as instant secondary backup
    this._writeLS(snapshot);

    try {
      await Promise.all([
        this.replaceStore('players', snapshot.players),
        this.replaceStore('tournaments', snapshot.tournaments),
        this.replaceStore('rounds', snapshot.rounds),
        this.replaceStore('games', snapshot.games),
        this.replaceStore('settings', snapshot.settings),
      ]);
    } catch (err) {
      console.warn('IndexedDB write failed; localStorage fallback retained.', err);
    }
  }

  async loadAppState() {
    try {
      await this.init();
      const [players, tournaments, roundsMeta, games, settingsArr] = await Promise.all([
        this.getAll('players'),
        this.getAll('tournaments'),
        this.getAll('rounds'),
        this.getAll('games'),
        this.getAll('settings'),
      ]);

      const activeTournament = tournaments.find((t) => t.id === 'active') || tournaments[0];
      if (!activeTournament && players.length === 0) {
        return this._loadFromLS();
      }

      const sortedRounds = [...roundsMeta].sort((a, b) => a.number - b.number);
      const rounds = sortedRounds.map((rm) => ({
        number: rm.number,
        createdAt: rm.createdAt,
        label: rm.label,
        games: games
          .filter((g) => g.roundNumber === rm.number)
          .sort((a, b) => (a.board || 0) - (b.board || 0)),
      }));

      const settings = settingsArr.find((s) => s.id === 'app_settings') || { darkMode: false };
      const cleanTournament = activeTournament ? { ...activeTournament } : null;
      if (cleanTournament) delete cleanTournament.id;

      return {
        players,
        tournament: cleanTournament,
        rounds,
        settings: { darkMode: Boolean(settings.darkMode) },
      };
    } catch {
      return this._loadFromLS();
    }
  }

  async clearAll() {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {
      // ignore
    }
    await this.init();
    if (!this.useFallback && this.db) {
      await Promise.all(STORES.map((s) => this.replaceStore(s, [])));
    }
  }

  _readLS() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _writeLS(data) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }

  _loadFromLS() {
    const data = this._readLS();
    if (!data || (!data.tournaments?.length && !data.players?.length)) return null;
    const activeTournament = (data.tournaments || [])[0] || null;
    const cleanTournament = activeTournament ? { ...activeTournament } : null;
    if (cleanTournament) delete cleanTournament.id;
    const games = data.games || [];
    const rounds = (data.rounds || [])
      .sort((a, b) => a.number - b.number)
      .map((rm) => ({
        number: rm.number,
        createdAt: rm.createdAt,
        label: rm.label,
        games: games
          .filter((g) => g.roundNumber === rm.number)
          .sort((a, b) => (a.board || 0) - (b.board || 0)),
      }));
    const settings = (data.settings || [])[0] || { darkMode: false };
    return {
      players: data.players || [],
      tournament: cleanTournament,
      rounds,
      settings: { darkMode: Boolean(settings.darkMode) },
    };
  }
}

export const db = new TournamentDB();
