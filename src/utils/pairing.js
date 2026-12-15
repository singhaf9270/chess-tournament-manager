import { computeStandings, getResultPoints } from './tiebreaks';

function uid(prefix = 'g') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Determine preferred color ('W' or 'B') and strictness (2 = must, 1 = prefers, 0 = neutral)
 */
function getColorPreference(colors) {
  if (!colors || colors.length === 0) return { pref: null, strength: 0, diff: 0 };
  let wCount = 0;
  let bCount = 0;
  for (const c of colors) {
    if (c === 'W') wCount++;
    else if (c === 'B') bCount++;
  }
  const diff = wCount - bCount;
  const last = colors[colors.length - 1];
  const prev = colors.length >= 2 ? colors[colors.length - 2] : null;

  // Absolute preference: played same color twice in a row OR color diff >= 2
  if ((last === 'W' && prev === 'W') || diff >= 2) {
    return { pref: 'B', strength: 2, diff };
  }
  if ((last === 'B' && prev === 'B') || diff <= -2) {
    return { pref: 'W', strength: 2, diff };
  }
  if (diff > 0) return { pref: 'B', strength: 1, diff };
  if (diff < 0) return { pref: 'W', strength: 1, diff };
  // Equal total: alternate from last game
  return { pref: last === 'W' ? 'B' : 'W', strength: 1, diff };
}

function assignColors(statA, statB, boardIdx) {
  const pA = getColorPreference(statA.colors);
  const pB = getColorPreference(statB.colors);

  if (pA.pref && pB.pref && pA.pref !== pB.pref) {
    return pA.pref === 'W' ? [statA.player.id, statB.player.id] : [statB.player.id, statA.player.id];
  }
  if (pA.strength > pB.strength && pA.pref) {
    return pA.pref === 'W' ? [statA.player.id, statB.player.id] : [statB.player.id, statA.player.id];
  }
  if (pB.strength > pA.strength && pB.pref) {
    return pB.pref === 'W' ? [statB.player.id, statA.player.id] : [statA.player.id, statB.player.id];
  }
  if (pA.diff !== pB.diff) {
    return pA.diff < pB.diff ? [statA.player.id, statB.player.id] : [statB.player.id, statA.player.id];
  }
  // Alternate initial color by board parity
  return boardIdx % 2 === 0
    ? [statA.player.id, statB.player.id]
    : [statB.player.id, statA.player.id];
}

function buildPlayedSet(rounds) {
  const played = new Set();
  for (const r of rounds || []) {
    for (const g of r.games || []) {
      if (g.whiteId && g.blackId) {
        played.add(`${g.whiteId}::${g.blackId}`);
        played.add(`${g.blackId}::${g.whiteId}`);
      }
    }
  }
  return played;
}

/**
 * Dutch Swiss Pairing (FIDE-inspired with score groups, top/bottom half split,
 * float handling, color balancing, no-rematch backtracking, and graceful fallback)
 */
export function generateSwissRound(players, rounds, tournament) {
  const standings = computeStandings(players, rounds, tournament);
  const playedSet = buildPlayedSet(rounds);
  const hasPlayed = (aId, bId) => playedSet.has(`${aId}::${bId}`);

  const statById = new Map(standings.map((s) => [s.player.id, s]));
  const activeList = [...standings];

  // 1. Handle odd number of players -> assign BYE to lowest-ranked player without prior BYE
  let byePlayer = null;
  if (activeList.length % 2 === 1) {
    for (let i = activeList.length - 1; i >= 0; i--) {
      if (!activeList[i].hadBye) {
        byePlayer = activeList.splice(i, 1)[0];
        break;
      }
    }
    if (!byePlayer) {
      byePlayer = activeList.pop();
    }
  }

  // 2. Group into score brackets (Dutch ordering: score desc, rating desc, seed asc)
  const ordered = activeList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const rDiff = (Number(b.player.rating) || 0) - (Number(a.player.rating) || 0);
    if (rDiff !== 0) return rDiff;
    return (a.seed || 999) - (b.seed || 999);
  });

  // Build Dutch candidate ordering: within each score group, pair S1 (top half) vs S2 (bottom half)
  const scoreGroups = [];
  for (const st of ordered) {
    const lastGrp = scoreGroups[scoreGroups.length - 1];
    if (lastGrp && Math.abs(lastGrp.score - st.score) < 0.001) {
      lastGrp.players.push(st);
    } else {
      scoreGroups.push({ score: st.score, players: [st] });
    }
  }

  const pairs = [];
  let floaters = [];

  for (let gIdx = 0; gIdx < scoreGroups.length; gIdx++) {
    const groupPlayers = [...floaters, ...scoreGroups[gIdx].players];
    floaters = [];

    if (groupPlayers.length === 0) continue;

    // Try Dutch top-half vs bottom-half pairing within this bracket
    const half = Math.floor(groupPlayers.length / 2);
    const s1 = groupPlayers.slice(0, half);
    const s2 = groupPlayers.slice(half);

    const usedInGroup = new Set();
    const groupPairs = [];

    for (const p1 of s1) {
      if (usedInGroup.has(p1.player.id)) continue;
      // Search S2 first for a non-rematch opponent with best color compatibility
      let bestOpp = null;
      let bestPenalty = Infinity;

      for (const p2 of s2) {
        if (usedInGroup.has(p2.player.id)) continue;
        if (hasPlayed(p1.player.id, p2.player.id)) continue;
        const c1 = getColorPreference(p1.colors);
        const c2 = getColorPreference(p2.colors);
        let penalty = 0;
        if (c1.pref && c2.pref && c1.pref === c2.pref) {
          penalty += (c1.strength + c2.strength) * 10;
        }
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          bestOpp = p2;
        }
      }

      // If no match in S2, check remaining unpaired in S1
      if (!bestOpp) {
        for (const p2 of s1) {
          if (p2.player.id === p1.player.id || usedInGroup.has(p2.player.id)) continue;
          if (hasPlayed(p1.player.id, p2.player.id)) continue;
          bestOpp = p2;
          break;
        }
      }

      if (bestOpp) {
        usedInGroup.add(p1.player.id);
        usedInGroup.add(bestOpp.player.id);
        groupPairs.push([p1, bestOpp]);
      }
    }

    // Pair any remaining within S2 if possible
    const leftover = groupPlayers.filter((p) => !usedInGroup.has(p.player.id));
    if (gIdx < scoreGroups.length - 1) {
      // Float down remaining unpaired players to next score group
      floaters = leftover;
      pairs.push(...groupPairs);
    } else {
      // Last group: try to pair remaining with each other
      pairs.push(...groupPairs);
      floaters = leftover;
    }
  }

  // 3. If floaters remain, run global backtracking over all active players to eliminate rematches
  let finalPairs = pairs;
  if (floaters.length > 0) {
    const btResult = backtrackPair(ordered, hasPlayed);
    if (btResult) {
      finalPairs = btResult;
    } else {
      // Absolute fallback: pair remaining floaters even if rematch is unavoidable (e.g. too many rounds)
      const rem = [...floaters];
      while (rem.length >= 2) {
        const a = rem.shift();
        const b = rem.shift();
        finalPairs.push([a, b]);
      }
    }
  }

  // Sort pairs by highest score / top board first
  finalPairs.sort((pA, pB) => {
    const maxA = Math.max(pA[0].score, pA[1].score);
    const maxB = Math.max(pB[0].score, pB[1].score);
    if (maxB !== maxA) return maxB - maxA;
    const sumA = pA[0].score + pA[1].score;
    const sumB = pB[0].score + pB[1].score;
    if (sumB !== sumA) return sumB - sumA;
    return Math.min(pA[0].seed, pA[1].seed) - Math.min(pB[0].seed, pB[1].seed);
  });

  const games = finalPairs.map(([a, b], idx) => {
    const [whiteId, blackId] = assignColors(
      statById.get(a.player.id),
      statById.get(b.player.id),
      idx
    );
    return {
      id: uid('sw'),
      board: idx + 1,
      whiteId,
      blackId,
      result: 'PENDING',
    };
  });

  if (byePlayer) {
    games.push({
      id: uid('bye'),
      board: games.length + 1,
      whiteId: byePlayer.player.id,
      blackId: null,
      result: 'BYE',
    });
  }

  return games;
}

function backtrackPair(orderedList, hasPlayed) {
  const n = orderedList.length;
  const used = new Array(n).fill(false);
  const result = [];
  let steps = 0;
  const MAX_STEPS = 40000;

  function dfs(pairedCount) {
    if (steps++ > MAX_STEPS) return false;
    if (pairedCount === n) return true;

    let first = -1;
    for (let i = 0; i < n; i++) {
      if (!used[i]) {
        first = i;
        break;
      }
    }
    used[first] = true;

    // Prefer opponents with closest score (Dutch style: half-offset first in same score group, then nearest)
    const candidates = [];
    for (let j = first + 1; j < n; j++) {
      if (!used[j] && !hasPlayed(orderedList[first].player.id, orderedList[j].player.id)) {
        candidates.push(j);
      }
    }

    for (const j of candidates) {
      used[j] = true;
      result.push([orderedList[first], orderedList[j]]);
      if (dfs(pairedCount + 2)) return true;
      result.pop();
      used[j] = false;
    }

    used[first] = false;
    return false;
  }

  return dfs(0) ? result : null;
}

/**
 * Round Robin (Circle / Berger method) — generates a specific round (1-based)
 */
export function generateRoundRobinRound(players, roundNumber) {
  const sorted = [...players].sort((a, b) => (a.seed || 999) - (b.seed || 999));
  const list = sorted.map((p) => p.id);
  if (list.length % 2 === 1) {
    list.push(null); // Ghost player for BYE
  }

  const n = list.length;
  const totalRounds = n - 1;
  const rIdx = (roundNumber - 1) % totalRounds;

  const rotating = list.slice(1);
  // Rotate clockwise rIdx times
  for (let i = 0; i < rIdx; i++) {
    rotating.unshift(rotating.pop());
  }

  const current = [list[0], ...rotating];
  const games = [];
  let board = 1;

  for (let i = 0; i < n / 2; i++) {
    const p1 = current[i];
    const p2 = current[n - 1 - i];
    if (p1 === null && p2 === null) continue;
    if (p1 === null || p2 === null) {
      const activeId = p1 || p2;
      games.push({
        id: uid('rr_bye'),
        board: 999,
        whiteId: activeId,
        blackId: null,
        result: 'BYE',
      });
    } else {
      // Alternate colors cleanly by round & board
      const swap = (i === 0 && rIdx % 2 === 1) || (i > 0 && (i + rIdx) % 2 === 1);
      games.push({
        id: uid('rr'),
        board: board++,
        whiteId: swap ? p2 : p1,
        blackId: swap ? p1 : p2,
        result: 'PENDING',
      });
    }
  }

  // Place BYE at the end with sequential board number
  const byes = games.filter((g) => g.result === 'BYE');
  const normal = games.filter((g) => g.result !== 'BYE');
  byes.forEach((b, idx) => {
    b.board = normal.length + idx + 1;
  });

  return [...normal, ...byes];
}

/**
 * Knockout (Single Elimination) — standard seeding bracket order
 */
function buildBracketOrder(size) {
  if (size <= 2) return [1, 2];
  const prev = buildBracketOrder(size / 2);
  const res = [];
  for (const seed of prev) {
    res.push(seed, size + 1 - seed);
  }
  return res;
}

export function getKnockoutRoundLabel(matchCount) {
  if (matchCount === 1) return 'فینال';
  if (matchCount === 2) return 'نیمه‌نهایی';
  if (matchCount === 4) return 'یک‌چهارم نهایی';
  if (matchCount === 8) return 'یک‌هشتم نهایی';
  return `دور حذفی (${matchCount} بازی)`;
}

export function generateKnockoutRound(players, rounds, tournament) {
  const byePoints = Number(tournament?.byePoints ?? 1);

  if (!rounds || rounds.length === 0) {
    const sorted = [...players].sort((a, b) => {
      const rDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
      if (rDiff !== 0) return rDiff;
      return (a.seed || 999) - (b.seed || 999);
    });

    let bracketSize = 2;
    while (bracketSize < sorted.length) bracketSize *= 2;

    const order = buildBracketOrder(bracketSize);
    const games = [];
    for (let i = 0; i < order.length; i += 2) {
      const p1 = sorted[order[i] - 1] || null;
      const p2 = sorted[order[i + 1] - 1] || null;
      if (!p1 && !p2) continue;

      if (p1 && !p2) {
        games.push({
          id: uid('ko_bye'),
          board: games.length + 1,
          whiteId: p1.id,
          blackId: null,
          result: 'BYE',
        });
      } else if (!p1 && p2) {
        games.push({
          id: uid('ko_bye'),
          board: games.length + 1,
          whiteId: p2.id,
          blackId: null,
          result: 'BYE',
        });
      } else {
        games.push({
          id: uid('ko'),
          board: games.length + 1,
          whiteId: p1.id,
          blackId: p2.id,
          result: 'PENDING',
        });
      }
    }

    return {
      games,
      label: getKnockoutRoundLabel(games.length),
    };
  }

  // Subsequent knockout rounds: advance winners from previous round
  const lastRound = rounds[rounds.length - 1];
  const winners = [];
  for (const g of lastRound.games || []) {
    if (g.result === 'BYE' || !g.blackId) {
      winners.push(g.whiteId);
      continue;
    }
    const [wPts, bPts] = getResultPoints(g.result, byePoints);
    if (wPts === null) {
      throw new Error('ابتدا نتیجه تمام بازی‌های دور قبل را مشخص کنید (در سیستم حذفی تساوی نیاز به تعیین برنده دارد).');
    }
    if (wPts === bPts) {
      throw new Error(`بازی میز ${g.board} مساوی است! در سیستم حذفی باید برنده (مثلاً از طریق بازی تکمیلی/آرماگدون) مشخص شود.`);
    }
    winners.push(wPts > bPts ? g.whiteId : g.blackId);
  }

  if (winners.length < 2) {
    throw new Error('قهرمان مسابقه مشخص شده است و دور جدیدی وجود ندارد.');
  }

  const games = [];
  for (let i = 0; i < winners.length; i += 2) {
    const w1 = winners[i];
    const w2 = winners[i + 1] || null;
    if (!w2) {
      games.push({
        id: uid('ko_bye'),
        board: games.length + 1,
        whiteId: w1,
        blackId: null,
        result: 'BYE',
      });
    } else {
      const swap = rounds.length % 2 === 1;
      games.push({
        id: uid('ko'),
        board: games.length + 1,
        whiteId: swap ? w2 : w1,
        blackId: swap ? w1 : w2,
        result: 'PENDING',
      });
    }
  }

  return {
    games,
    label: getKnockoutRoundLabel(games.length),
  };
}

export function getRecommendedRounds(playerCount, system) {
  if (playerCount < 2) return 3;
  if (system === 'round-robin') {
    return playerCount % 2 === 0 ? playerCount - 1 : playerCount;
  }
  if (system === 'knockout') {
    return Math.ceil(Math.log2(playerCount));
  }
  // Swiss recommendation
  return Math.max(3, Math.min(9, Math.ceil(Math.log2(playerCount)) + 1));
}
