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

  if ((last === 'W' && prev === 'W') || diff >= 2) {
    return { pref: 'B', strength: 2, diff };
  }
  if ((last === 'B' && prev === 'B') || diff <= -2) {
    return { pref: 'W', strength: 2, diff };
  }
  if (diff > 0) return { pref: 'B', strength: 1, diff };
  if (diff < 0) return { pref: 'W', strength: 1, diff };
  return { pref: last === 'W' ? 'B' : 'W', strength: 1, diff };
}

function colorConflictPenalty(statA, statB) {
  const c1 = getColorPreference(statA?.colors);
  const c2 = getColorPreference(statB?.colors);
  if (c1.pref && c2.pref && c1.pref === c2.pref) {
    return (c1.strength + c2.strength) * 10;
  }
  return 0;
}

function assignColors(statA, statB, boardIdx) {
  const pA = getColorPreference(statA?.colors);
  const pB = getColorPreference(statB?.colors);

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
 * Dutch Swiss Pairing (FIDE-inspired with score brackets, S1 vs S2 split,
 * S2 internal leftover pairing, float down, and Dutch-aware global backtracking)
 */
export function generateSwissRound(players, rounds, tournament) {
  const standings = computeStandings(players, rounds, tournament);
  const playedSet = buildPlayedSet(rounds);
  const hasPlayed = (aId, bId) => playedSet.has(`${aId}::${bId}`);

  const statById = new Map(standings.map((s) => [s.player.id, s]));
  const activeList = [...standings];

  // 1. Assign BYE to lowest-ranked player without prior BYE if odd count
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

  // 2. Dutch ordering: score desc, rating desc, seed asc
  const ordered = activeList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const rDiff = (Number(b.player.rating) || 0) - (Number(a.player.rating) || 0);
    if (rDiff !== 0) return rDiff;
    return (a.seed || 999) - (b.seed || 999);
  });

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

    const half = Math.floor(groupPlayers.length / 2);
    const s1 = groupPlayers.slice(0, half);
    const s2 = groupPlayers.slice(half);

    const usedInGroup = new Set();
    const groupPairs = [];

    // Pair S1 (top half) against S2 (bottom half) preferring best color compatibility
    for (const p1 of s1) {
      if (usedInGroup.has(p1.player.id)) continue;
      let bestOpp = null;
      let bestPenalty = Infinity;

      for (const p2 of s2) {
        if (usedInGroup.has(p2.player.id)) continue;
        if (hasPlayed(p1.player.id, p2.player.id)) continue;
        const penalty = colorConflictPenalty(p1, p2);
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          bestOpp = p2;
        }
      }

      // Fallback within S1 if no eligible S2 opponent
      if (!bestOpp) {
        for (const p2 of s1) {
          if (p2.player.id === p1.player.id || usedInGroup.has(p2.player.id)) continue;
          if (hasPlayed(p1.player.id, p2.player.id)) continue;
          const penalty = colorConflictPenalty(p1, p2);
          if (penalty < bestPenalty) {
            bestPenalty = penalty;
            bestOpp = p2;
          }
        }
      }

      if (bestOpp) {
        usedInGroup.add(p1.player.id);
        usedInGroup.add(bestOpp.player.id);
        groupPairs.push([p1, bestOpp]);
      }
    }

    // Pair any remaining unmatched players within S2 with each other before floating down
    const remainingS2 = s2.filter((p) => !usedInGroup.has(p.player.id));
    for (let i = 0; i < remainingS2.length; i++) {
      const p1 = remainingS2[i];
      if (usedInGroup.has(p1.player.id)) continue;
      let bestOpp = null;
      let bestPenalty = Infinity;
      for (let j = i + 1; j < remainingS2.length; j++) {
        const p2 = remainingS2[j];
        if (usedInGroup.has(p2.player.id)) continue;
        if (hasPlayed(p1.player.id, p2.player.id)) continue;
        const penalty = colorConflictPenalty(p1, p2);
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          bestOpp = p2;
        }
      }
      if (bestOpp) {
        usedInGroup.add(p1.player.id);
        usedInGroup.add(bestOpp.player.id);
        groupPairs.push([p1, bestOpp]);
      }
    }

    const leftover = groupPlayers.filter((p) => !usedInGroup.has(p.player.id));
    pairs.push(...groupPairs);
    floaters = leftover;
  }

  // 3. Global Dutch-aware backtracking if floaters remain
  let finalPairs = pairs;
  if (floaters.length > 0) {
    const btResult = backtrackPair(ordered, hasPlayed);
    if (btResult) {
      finalPairs = btResult;
    } else {
      // Absolute fallback when rounds exceed max unique pairings
      const rem = [...floaters];
      while (rem.length >= 2) {
        const a = rem.shift();
        const b = rem.shift();
        finalPairs.push([a, b]);
      }
    }
  }

  // Order boards by highest score / seed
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

/**
 * Dutch-aware backtracking: orders candidates by score proximity, Dutch half-offset
 * inside the same score group, and color preference compatibility.
 */
function backtrackPair(orderedList, hasPlayed) {
  const n = orderedList.length;
  const used = new Array(n).fill(false);
  const result = [];
  let steps = 0;
  const MAX_STEPS = 50000;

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
    const pFirst = orderedList[first];

    // Collect available non-rematch candidates and score them using Dutch heuristics
    const sameScoreIndices = [];
    for (let j = first + 1; j < n; j++) {
      if (!used[j] && Math.abs(orderedList[j].score - pFirst.score) < 0.001) {
        sameScoreIndices.push(j);
      }
    }
    const targetHalfPos = Math.floor(sameScoreIndices.length / 2);

    const candidates = [];
    for (let j = first + 1; j < n; j++) {
      if (used[j] || hasPlayed(pFirst.player.id, orderedList[j].player.id)) continue;
      const pCand = orderedList[j];
      const scoreDiff = Math.abs(pFirst.score - pCand.score);
      const colorPen = colorConflictPenalty(pFirst, pCand);
      let dutchDist = 0;
      if (scoreDiff < 0.001 && sameScoreIndices.length > 1) {
        const pos = sameScoreIndices.indexOf(j);
        dutchDist = Math.abs(pos - targetHalfPos);
      }
      candidates.push({ j, scoreDiff, dutchDist, colorPen });
    }

    candidates.sort((a, b) => {
      if (a.scoreDiff !== b.scoreDiff) return a.scoreDiff - b.scoreDiff;
      if (a.colorPen !== b.colorPen) return a.colorPen - b.colorPen;
      return a.dutchDist - b.dutchDist;
    });

    for (const c of candidates) {
      used[c.j] = true;
      result.push([pFirst, orderedList[c.j]]);
      if (dfs(pairedCount + 2)) return true;
      result.pop();
      used[c.j] = false;
    }

    used[first] = false;
    return false;
  }

  return dfs(0) ? result : null;
}

/**
 * True FIDE Berger Table Round Robin:
 * Guarantees every player plays every other player once, max color diff <= 1,
 * and max consecutive same color <= 2 (strictly 1 for odd player counts).
 * Automatically reverses colors if generating a double round-robin (return leg).
 */
export function generateRoundRobinRound(players, roundNumber) {
  const sorted = [...players].sort((a, b) => (a.seed || 999) - (b.seed || 999));
  const list = sorted.map((p) => p.id);
  if (list.length % 2 === 1) {
    list.push(null); // Ghost player for BYE
  }

  const n = list.length;
  const cycleRounds = n - 1;
  const zeroRound = roundNumber - 1;
  const rIdx = zeroRound % cycleRounds;
  const isReturnLeg = Math.floor(zeroRound / cycleRounds) % 2 === 1;

  const half = n / 2;
  const pivot = list[n - 1];
  const ring = list.slice(0, n - 1);

  // Official FIDE Berger rotation shift by half positions each round
  const shift = (rIdx * half) % (n - 1);
  const rot = [...ring.slice(shift), ...ring.slice(0, shift)];

  const rawPairs = [];
  // Board 1: alternates color with pivot player every round
  if (rIdx % 2 === 0) {
    rawPairs.push([rot[0], pivot]);
  } else {
    rawPairs.push([pivot, rot[0]]);
  }
  // Remaining boards: rot[i] (White) vs rot[n - 1 - i] (Black)
  for (let i = 1; i < half; i++) {
    rawPairs.push([rot[i], rot[n - 1 - i]]);
  }

  const normal = [];
  const byes = [];
  let board = 1;

  for (const [a, b] of rawPairs) {
    if (a === null && b === null) continue;
    if (a === null || b === null) {
      byes.push({
        id: uid('rr_bye'),
        board: 999,
        whiteId: a || b,
        blackId: null,
        result: 'BYE',
      });
    } else {
      const whiteId = isReturnLeg ? b : a;
      const blackId = isReturnLeg ? a : b;
      normal.push({
        id: uid('rr'),
        board: board++,
        whiteId,
        blackId,
        result: 'PENDING',
      });
    }
  }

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
  if (matchCount === 16) return 'یک‌شانزدهم نهایی';
  return `دور حذفی (${matchCount} بازی)`;
}

export function generateKnockoutRound(players, rounds, tournament) {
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

  // Subsequent knockout rounds: advance winners with true color-history balancing
  const standings = computeStandings(players, rounds, tournament);
  const statById = new Map(standings.map((s) => [s.player.id, s]));

  const lastRound = rounds[rounds.length - 1];
  const winners = [];
  for (const g of lastRound.games || []) {
    if (g.result === 'BYE' || !g.blackId) {
      winners.push(g.whiteId);
      continue;
    }
    const [wPts, bPts] = getResultPoints(g.result, 1, 'knockout');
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
      const [whiteId, blackId] = assignColors(statById.get(w1), statById.get(w2), games.length);
      games.push({
        id: uid('ko'),
        board: games.length + 1,
        whiteId,
        blackId,
        result: 'PENDING',
      });
    }
  }

  return {
    games,
    label: getKnockoutRoundLabel(games.length),
  };
}

/**
 * Builds the full projected Knockout Bracket Tree (Round 1 -> Final + Champion)
 * so both on-screen UI and A4 Print render aligned binary-tree connectors.
 */
export function buildKnockoutBracketModel(players, rounds, tournament) {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const round1Games = rounds?.[0]?.games || [];
  let bracketSize = 2;
  const baseCount = Math.max(2, players.length, round1Games.length * 2);
  while (bracketSize < baseCount) bracketSize *= 2;

  const totalStages = Math.max(1, Math.round(Math.log2(bracketSize)));
  const columns = [];

  for (let s = 0; s < totalStages; s++) {
    const expectedMatches = bracketSize / Math.pow(2, s + 1);
    const actualRound = rounds?.[s] || null;
    const prevCol = s > 0 ? columns[s - 1] : null;
    const matches = [];

    for (let m = 0; m < expectedMatches; m++) {
      const g = actualRound?.games?.[m] || null;

      if (g) {
        const wPlayer = playerMap.get(g.whiteId) || null;
        const bPlayer = g.blackId ? playerMap.get(g.blackId) || null : null;
        const isBye = g.result === 'BYE' || !g.blackId;
        const [wPts, bPts] = getResultPoints(g.result, 1, 'knockout');
        const wWin = isBye || (wPts !== null && wPts > bPts);
        const bWin = !isBye && wPts !== null && bPts > wPts;
        const winnerPlayer = wWin ? wPlayer : bWin ? bPlayer : null;

        matches.push({
          key: g.id,
          roundNumber: actualRound.number,
          gameId: g.id,
          board: g.board || m + 1,
          isFuture: false,
          isBye,
          result: g.result,
          top: {
            player: wPlayer,
            label: wPlayer?.name || '---',
            team: wPlayer?.team || '',
            seed: wPlayer?.seed || null,
            score: wPts,
            isWinner: wWin,
            color: 'W',
          },
          bottom: {
            player: bPlayer,
            label: isBye ? 'استراحت (صعود خودکار)' : bPlayer?.name || '---',
            team: bPlayer?.team || '',
            seed: bPlayer?.seed || null,
            score: isBye ? null : bPts,
            isWinner: bWin,
            color: isBye ? 'BYE' : 'B',
          },
          winnerPlayer,
        });
      } else {
        // Projected future match fed by matches 2*m and 2*m+1 of previous stage
        const feederA = prevCol?.matches?.[m * 2] || null;
        const feederB = prevCol?.matches?.[m * 2 + 1] || null;
        const advA = feederA?.winnerPlayer || null;
        const advB = feederB?.winnerPlayer || null;

        matches.push({
          key: `proj_${s}_${m}`,
          roundNumber: s + 1,
          gameId: null,
          board: m + 1,
          isFuture: true,
          isBye: false,
          result: 'PENDING',
          top: {
            player: advA,
            label: advA ? advA.name : `برنده میز ${m * 2 + 1}`,
            team: advA?.team || '',
            seed: advA?.seed || null,
            score: null,
            isWinner: false,
            isPlaceholder: !advA,
            color: null,
          },
          bottom: {
            player: advB,
            label: advB ? advB.name : `برنده میز ${m * 2 + 2}`,
            team: advB?.team || '',
            seed: advB?.seed || null,
            score: null,
            isWinner: false,
            isPlaceholder: !advB,
            color: null,
          },
          winnerPlayer: null,
        });
      }
    }

    columns.push({
      stageIndex: s,
      roundNumber: s + 1,
      label: actualRound?.label || getKnockoutRoundLabel(expectedMatches),
      isGenerated: Boolean(actualRound),
      matches,
    });
  }

  const finalMatch = columns[columns.length - 1]?.matches?.[0] || null;
  const champion = finalMatch?.winnerPlayer || null;

  return {
    bracketSize,
    totalStages,
    columns,
    champion,
  };
}

/**
 * Smart Tournament Recommendations (Rounds, Top-N, Bye Points)
 */
export function getRecommendedRounds(playerCount, system) {
  if (playerCount < 2) return 3;
  if (system === 'round-robin') {
    return playerCount % 2 === 0 ? playerCount - 1 : playerCount;
  }
  if (system === 'knockout') {
    return Math.ceil(Math.log2(playerCount));
  }
  // Swiss recommendation: ceil(log2(N)) + 1, bounded cleanly
  const maxSafe = Math.max(1, playerCount - 1);
  return Math.min(maxSafe, Math.max(3, Math.min(9, Math.ceil(Math.log2(playerCount)) + 1)));
}

export function getRecommendedTopN(playerCount) {
  if (playerCount <= 4) {
    return {
      count: Math.max(1, Math.min(2, playerCount)),
      note: 'برای جمعیت کم (تا ۴ نفر)، تقدیر از ۱ تا ۲ نفر اول منطقی‌تر است.',
    };
  }
  if (playerCount <= 16) {
    return {
      count: 3,
      note: 'استاندارد مسابقات مدرسه‌ای (۵ تا ۱۶ نفر): ۳ نفر اول روی سکوی قهرمانی.',
    };
  }
  if (playerCount <= 32) {
    return {
      count: 5,
      note: 'برای ۱۷ تا ۳۲ نفر، علاوه بر ۳ نفر سکو، تقدیر تا نفر ۵م انگیزه دانش‌آموزان را بالا می‌برد.',
    };
  }
  return {
    count: 8,
    note: 'برای مسابقات پرجمعیت (بالای ۳۲ نفر)، انتخاب ۵ تا ۸ نفر برتر (یا یک‌چهارم بالایی جدول) توصیه می‌شود.',
  };
}

export function getRecommendedByePoints(system) {
  if (system === 'knockout') {
    return {
      value: 1,
      label: '۱ امتیاز کامل (الزامی در حذفی)',
      note: 'در سیستم حذفی، بازیکن استراحت‌خورده باید با امتیاز کامل به دور بعد صعود کند.',
    };
  }
  return {
    value: 1,
    label: '۱ امتیاز کامل (پیشنهادی برای مدارس)',
    note: 'در مسابقات دانش‌آموزی برای استراحت اجباری (تعداد فرد) ۱ امتیاز کامل منصفانه‌تر است؛ نیم‌امتیاز (½) بیشتر برای استراحت درخواستی بازیکن در مسابقات رسمی فیده کاربرد دارد.',
  };
}
