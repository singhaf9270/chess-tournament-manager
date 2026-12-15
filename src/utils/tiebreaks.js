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
  wins: 'تعداد برد واقعی',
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

export const TIEBREAK_DESCRIPTIONS = {
  buchholz:
    'مجموع امتیاز نهایی تمام حریفانی که بازیکن با آن‌ها بازی کرده است. هرچه حریفان قوی‌تر باشند، این عدد بالاتر است (در دور استراحت یا فنی، امتیاز خود بازیکن طبق آیین‌نامه فیده لحاظ می‌شود).',
  buchholzCut1:
    'مانند بوخهولتز کامل است، اما امتیاز ضعیف‌ترین حریف حذف می‌شود تا یک قرعه ضعیف به بازیکن ضرر نزند.',
  buchholzMedian:
    'هم قوی‌ترین و هم ضعیف‌ترین حریف از مجموع بوخهولتز حذف می‌شوند (مناسب مسابقات بالای ۴ دور).',
  sonnebornBerger:
    'مجموع امتیاز کامل حریفانی که شکست داده‌اید به اضافه نصف امتیاز حریفانی که با آن‌ها مساوی کرده‌اید. کیفیت بردها را می‌سنجد.',
  directEncounter:
    'نتیجه بازی رو در روی بازیکنان هم‌امتیاز. طبق قانون فیده، فقط زمانی اعمال می‌شود که همه اعضای گروه هم‌امتیاز با یکدیگر بازی کرده باشند.',
  wins:
    'تعداد پیروزی‌های واقعی روی تخته شطرنج (بردهای فنی و استراحت در این معیار شمرده نمی‌شوند).',
  progressive:
    'مجموع امتیاز بازیکن پس از پایان هر دور. بازیکنانی که در دورهای ابتدایی امتیاز بیشتری گرفته‌اند امتیاز تجمعی بالاتری دارند.',
  avgOppRating:
    'میانگین درجه بین‌المللی یا مدرسه‌ای (ریتینگ) حریفان واقعی بازیکن در طول مسابقه.',
};

/**
 * Returns [whitePts, blackPts] for a game result.
 * In Knockout mode, BYE always grants 1 full point so top seeds advance fairly.
 */
export function getResultPoints(result, byePoints = 1, system = 'swiss') {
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
      return [system === 'knockout' ? 1 : Number(byePoints) || 1, 0];
    default:
      return [null, null];
  }
}

export function isGameFinished(game) {
  return Boolean(game && game.result && game.result !== 'PENDING');
}

export function computeStandings(players, rounds, tournament) {
  const system = tournament?.system || 'swiss';
  const byePoints = Number(tournament?.byePoints ?? 1);
  const tiebreakOrder =
    tournament?.tiebreakOrder?.length > 0 ? tournament.tiebreakOrder : DEFAULT_TIEBREAK_ORDER;

  const statsMap = new Map();
  players.forEach((p, idx) => {
    statsMap.set(p.id, {
      player: p,
      seed: p.seed || idx + 1,
      played: 0, // Over-the-board played games (wins + draws + losses === played)
      wins: 0, // Real OTB wins
      draws: 0,
      losses: 0,
      forfeitWins: 0,
      forfeitLosses: 0,
      byes: 0,
      unplayedRounds: 0,
      score: 0,
      progressive: 0,
      buchholz: 0,
      buchholzCut1: 0,
      buchholzMedian: 0,
      sonnebornBerger: 0,
      directEncounter: 0,
      avgOppRating: 0,
      knockoutStage: 0,
      opponents: [], // { oppId, ptsScored, round, isForfeit }
      colors: [],
      hadBye: false,
      history: [],
    });
  });

  // 1. Accumulate round-by-round scores and progressive score (only for rounds with finished games)
  const sortedRounds = [...(rounds || [])].sort((a, b) => a.number - b.number);
  for (const round of sortedRounds) {
    let roundHasFinishedGame = false;
    const isFinalKnockoutRound = system === 'knockout' && (round.games || []).length === 1;

    for (const game of round.games || []) {
      const [wPts, bPts] = getResultPoints(game.result, byePoints, system);
      if (wPts === null) continue;
      roundHasFinishedGame = true;

      const wStat = statsMap.get(game.whiteId);
      const bStat = game.blackId ? statsMap.get(game.blackId) : null;

      if (game.result === 'BYE' || !game.blackId) {
        if (wStat) {
          wStat.score = round2(wStat.score + wPts);
          wStat.byes += 1;
          wStat.unplayedRounds += 1;
          wStat.hadBye = true;
          if (system === 'knockout') {
            wStat.knockoutStage = Math.max(wStat.knockoutStage, round.number * 2);
          }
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
        wStat.score = round2(wStat.score + wPts);
        if (isForfeit) {
          wStat.unplayedRounds += 1;
          if (wPts === 1) wStat.forfeitWins += 1;
          else wStat.forfeitLosses += 1;
        } else {
          wStat.played += 1;
          if (wPts === 1) wStat.wins += 1;
          else if (wPts === 0.5) wStat.draws += 1;
          else wStat.losses += 1;
          wStat.colors.push('W');
        }
        if (system === 'knockout') {
          const stageVal =
            wPts > bPts
              ? isFinalKnockoutRound
                ? round.number * 2 + 2
                : round.number * 2
              : round.number * 2 - 1;
          wStat.knockoutStage = Math.max(wStat.knockoutStage, stageVal);
        }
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
        bStat.score = round2(bStat.score + bPts);
        if (isForfeit) {
          bStat.unplayedRounds += 1;
          if (bPts === 1) bStat.forfeitWins += 1;
          else bStat.forfeitLosses += 1;
        } else {
          bStat.played += 1;
          if (bPts === 1) bStat.wins += 1;
          else if (bPts === 0.5) bStat.draws += 1;
          else bStat.losses += 1;
          bStat.colors.push('B');
        }
        if (system === 'knockout') {
          const stageVal =
            bPts > wPts
              ? isFinalKnockoutRound
                ? round.number * 2 + 2
                : round.number * 2
              : round.number * 2 - 1;
          bStat.knockoutStage = Math.max(bStat.knockoutStage, stageVal);
        }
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

    // Only add to progressive score for rounds that actually have recorded results
    if (roundHasFinishedGame) {
      statsMap.forEach((st) => {
        st.progressive = round2(st.progressive + st.score);
      });
    }
  }

  // 2. Compute opponent-based tiebreaks (FIDE-aligned Buchholz, Cut-1, Median, SB, Avg Opp Rating)
  statsMap.forEach((st) => {
    const oppScores = [];
    const oppRatings = [];
    let sb = 0;

    for (const rec of st.opponents) {
      if (rec.isForfeit) {
        // Unplayed forfeit game: handled via unplayedRounds virtual opponent below
        continue;
      }
      const opp = statsMap.get(rec.oppId);
      if (!opp) continue;
      oppScores.push(opp.score);
      if (Number(opp.player.rating) > 0) {
        oppRatings.push(Number(opp.player.rating));
      }
      if (rec.ptsScored === 1) sb += opp.score;
      else if (rec.ptsScored === 0.5) sb += opp.score * 0.5;
    }

    // FIDE 2023 rule for unplayed rounds (BYE / forfeit) in Buchholz:
    // virtual opponent's score equals the player's own final score
    for (let i = 0; i < st.unplayedRounds; i++) {
      oppScores.push(st.score);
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

  // 3. Direct Encounter (FIDE rule: applies ONLY if every tied player played every other tied player)
  const byScore = new Map();
  statsMap.forEach((st) => {
    const key = String(st.score);
    if (!byScore.has(key)) byScore.set(key, []);
    byScore.get(key).push(st);
  });

  byScore.forEach((group) => {
    if (group.length < 2) return;
    const ids = new Set(group.map((g) => g.player.id));

    let allMetEachOther = true;
    const groupScores = new Map();

    for (const st of group) {
      const metIds = new Set();
      let de = 0;
      for (const rec of st.opponents) {
        if (ids.has(rec.oppId) && rec.oppId !== st.player.id) {
          metIds.add(rec.oppId);
          de += rec.ptsScored;
        }
      }
      if (metIds.size < group.length - 1) {
        allMetEachOther = false;
        break;
      }
      groupScores.set(st.player.id, round2(de));
    }

    if (allMetEachOther) {
      group.forEach((st) => {
        st.directEncounter = groupScores.get(st.player.id) ?? 0;
      });
    }
  });

  // 4. Sort standings
  const list = Array.from(statsMap.values());
  list.sort((a, b) => {
    if (system === 'knockout' && b.knockoutStage !== a.knockoutStage) {
      return b.knockoutStage - a.knockoutStage;
    }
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
