export const DEFAULT_TIEBREAK_ORDER = [
  'buchholz',
  'buchholzCut1',
  'sonnebornBerger',
  'directEncounter',
  'wins',
  'progressive',
  'buchholzMedian',
  'avgOppRating',
];

export const TIEBREAK_LABELS = {
  buchholz: 'بوخهولتز کامل',
  buchholzCut1: 'بوخهولتز کات-۱',
  buchholzMedian: 'بوخهولتز میانه',
  sonnebornBerger: 'سونه‌بورن-برگر',
  directEncounter: 'رویارویی مستقیم',
  wins: 'تعداد برد',
  progressive: 'امتیاز تجمعی',
  avgOppRating: 'میانگین ریتینگ حریفان',
};

export const TIEBREAK_SHORT = {
  buchholz: 'BH',
  buchholzCut1: 'BH-C1',
  buchholzMedian: 'BH-M',
  sonnebornBerger: 'SB',
  directEncounter: 'DE',
  wins: 'برد',
  progressive: 'تجمعی',
  avgOppRating: 'میانگین ریت',
};

/**
 * Returns [whitePts, blackPts] for a game result.
 */
export function getResultPoints(result, byePoints = 1) {
  switch (result) {
    case '1-0':
    case '1-0F':
      return [1, 0];
    case '0-1':
    case '0-1F':
      return [0, 1];
    case '0.5-0.5':
      return [0.5, 0.5];
    case '0-0F':
      return [0, 0];
    case 'BYE':
      return [Number(byePoints) || 1, 0];
    default:
      return [null, null];
  }
}

export function isGameFinished(game) {
  return Boolean(game && game.result && game.result !== 'PENDING');
}

export function computeStandings(players, rounds, tournament) {
  const byePoints = Number(tournament?.byePoints ?? 1);
  const tiebreakOrder =
    tournament?.tiebreakOrder?.length > 0 ? tournament.tiebreakOrder : DEFAULT_TIEBREAK_ORDER;

  const statsMap = new Map();
  players.forEach((p, idx) => {
    statsMap.set(p.id, {
      player: p,
      seed: p.seed || idx + 1,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      byes: 0,
      score: 0,
      progressive: 0,
      buchholz: 0,
      buchholzCut1: 0,
      buchholzMedian: 0,
      sonnebornBerger: 0,
      directEncounter: 0,
      avgOppRating: 0,
      opponents: [], // { oppId, ptsScored, round, color, result, isForfeit }
      colors: [],
      hadBye: false,
      history: [],
    });
  });

  // 1. Accumulate round-by-round scores and progressive score
  const sortedRounds = [...(rounds || [])].sort((a, b) => a.number - b.number);
  for (const round of sortedRounds) {
    for (const game of round.games || []) {
      const [wPts, bPts] = getResultPoints(game.result, byePoints);
      if (wPts === null) continue;

      const wStat = statsMap.get(game.whiteId);
      const bStat = game.blackId ? statsMap.get(game.blackId) : null;

      if (game.result === 'BYE' || !game.blackId) {
        if (wStat) {
          wStat.score += wPts;
          wStat.byes += 1;
          wStat.hadBye = true;
          wStat.history.push({
            round: round.number,
            board: game.board,
            color: 'BYE',
            opponentId: null,
            result: 'BYE',
            points: wPts,
          });
        }
        continue;
      }

      const isForfeit = game.result.endsWith('F');

      if (wStat) {
        wStat.played += 1;
        wStat.score += wPts;
        if (wPts === 1) wStat.wins += 1;
        else if (wPts === 0.5) wStat.draws += 1;
        else wStat.losses += 1;
        if (!isForfeit) wStat.colors.push('W');
        wStat.opponents.push({
          oppId: game.blackId,
          ptsScored: wPts,
          round: round.number,
          isForfeit,
        });
        wStat.history.push({
          round: round.number,
          board: game.board,
          color: 'W',
          opponentId: game.blackId,
          result: game.result,
          points: wPts,
        });
      }

      if (bStat) {
        bStat.played += 1;
        bStat.score += bPts;
        if (bPts === 1) bStat.wins += 1;
        else if (bPts === 0.5) bStat.draws += 1;
        else bStat.losses += 1;
        if (!isForfeit) bStat.colors.push('B');
        bStat.opponents.push({
          oppId: game.whiteId,
          ptsScored: bPts,
          round: round.number,
          isForfeit,
        });
        bStat.history.push({
          round: round.number,
          board: game.board,
          color: 'B',
          opponentId: game.whiteId,
          result: game.result,
          points: bPts,
        });
      }
    }

    // Add current cumulative score to progressive score at the end of each round
    statsMap.forEach((st) => {
      st.progressive += st.score;
    });
  }

  // 2. Compute opponent-based tiebreaks (Buchholz, Cut-1, Median, SB, Avg Opp Rating)
  statsMap.forEach((st) => {
    const oppScores = [];
    const oppRatings = [];
    let sb = 0;

    for (const rec of st.opponents) {
      const opp = statsMap.get(rec.oppId);
      if (!opp) continue;
      oppScores.push(opp.score);
      if (Number(opp.player.rating) > 0) {
        oppRatings.push(Number(opp.player.rating));
      }
      if (rec.ptsScored === 1) sb += opp.score;
      else if (rec.ptsScored === 0.5) sb += opp.score * 0.5;
    }

    // Virtual opponent score for byes (standard FIDE-like approximation: player's own score or half)
    for (let i = 0; i < st.byes; i++) {
      oppScores.push(st.score * 0.5);
    }

    const totalBH = oppScores.reduce((a, b) => a + b, 0);
    st.buchholz = round2(totalBH);

    if (oppScores.length > 1) {
      const sorted = [...oppScores].sort((a, b) => a - b);
      st.buchholzCut1 = round2(totalBH - sorted[0]);
      if (sorted.length > 2) {
        st.buchholzMedian = round2(totalBH - sorted[0] - sorted[sorted.length - 1]);
      } else {
        st.buchholzMedian = st.buchholzCut1;
      }
    } else {
      st.buchholzCut1 = st.buchholz;
      st.buchholzMedian = st.buchholz;
    }

    st.sonnebornBerger = round2(sb);
    st.avgOppRating =
      oppRatings.length > 0
        ? round2(oppRatings.reduce((a, b) => a + b, 0) / oppRatings.length)
        : 0;
  });

  // 3. Compute Direct Encounter score among tied score groups
  const byScore = new Map();
  statsMap.forEach((st) => {
    const key = String(st.score);
    if (!byScore.has(key)) byScore.set(key, []);
    byScore.get(key).push(st);
  });

  byScore.forEach((group) => {
    if (group.length < 2) return;
    const ids = new Set(group.map((g) => g.player.id));
    group.forEach((st) => {
      let de = 0;
      for (const rec of st.opponents) {
        if (ids.has(rec.oppId)) de += rec.ptsScored;
      }
      st.directEncounter = round2(de);
    });
  });

  // 4. Sort standings
  const list = Array.from(statsMap.values());
  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    for (const tb of tiebreakOrder) {
      const diff = (b[tb] ?? 0) - (a[tb] ?? 0);
      if (Math.abs(diff) > 0.0001) return diff;
    }
    const rDiff = (Number(b.player.rating) || 0) - (Number(a.player.rating) || 0);
    if (rDiff !== 0) return rDiff;
    return (a.seed || 999) - (b.seed || 999);
  });

  list.forEach((item, index) => {
    item.rank = index + 1;
  });

  return list;
}

export function computeTeamStandings(standings) {
  const teamMap = new Map();
  for (const row of standings) {
    const teamName = (row.player.team || '').trim();
    if (!teamName) continue;
    if (!teamMap.has(teamName)) {
      teamMap.set(teamName, {
        team: teamName,
        members: [],
        totalScore: 0,
        totalWins: 0,
        totalBuchholz: 0,
        avgScore: 0,
      });
    }
    const entry = teamMap.get(teamName);
    entry.members.push(row);
    entry.totalScore = round2(entry.totalScore + row.score);
    entry.totalWins += row.wins;
    entry.totalBuchholz = round2(entry.totalBuchholz + row.buchholz);
  }

  const teams = Array.from(teamMap.values()).map((t) => ({
    ...t,
    avgScore: t.members.length > 0 ? round2(t.totalScore / t.members.length) : 0,
  }));

  teams.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.totalBuchholz !== a.totalBuchholz) return b.totalBuchholz - a.totalBuchholz;
    if (b.totalWins !== a.totalWins) return b.totalWins - a.totalWins;
    return b.avgScore - a.avgScore;
  });

  teams.forEach((t, i) => {
    t.rank = i + 1;
  });
  return teams;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}
