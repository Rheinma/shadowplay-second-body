// Campaign rank: grade, masks, near misses, fooled guards and time
// collapse into one S / A / B act rank. Best ranks persist locally;
// storage is optional and every access is guarded for file:// play.
'use strict';
var SP = window.SP || (window.SP = {});

SP.actRank = function (G) {
  var grade = G.stats.bodySeen === 0 && G.stats.shadowSeen === 0 ? 'GHOST' :
    G.stats.bodySeen === 0 ? 'SHADOW' : 'SPOTTED';
  var masks = G.masksTaken.filter(Boolean).length;
  var score = (grade === 'GHOST' ? 55 : grade === 'SHADOW' ? 38 : 16) +
    masks * 9 + Math.min(8, (G.stats.nearMiss || 0) * 3) +
    Math.min(8, (G.stats.fooled || 0) * 4) +
    (G.actTime <= 45 ? 8 : G.actTime <= 75 ? 4 : 0);
  return { rank: score >= 82 ? 'S' : score >= 58 ? 'A' : 'B', score: score, grade: grade, masks: masks };
};
SP.loadBestRanks = function () {
  try {
    var raw = window.localStorage && window.localStorage.getItem('shadowplay-best-ranks');
    var parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) { return {}; }
};
SP.saveBestRank = function (actIndex, result) {
  var best = SP.loadBestRanks();
  var order = { B: 1, A: 2, S: 3 };
  var old = best[actIndex];
  if (!old || order[result.rank] > order[old.rank] ||
      (result.rank === old.rank && result.masks > old.masks)) {
    best[actIndex] = { rank: result.rank, masks: result.masks };
    try {
      if (window.localStorage) {
        window.localStorage.setItem('shadowplay-best-ranks', JSON.stringify(best));
      }
    } catch (e) { /* private mode / file://: rank still shows this session */ }
  }
  return best;
};
SP.campaignRank = function (results) {
  if (!results.length) return 'B';
  var avg = results.reduce(function (sum, r) { return sum + r.score; }, 0) / results.length;
  return avg >= 82 ? 'S' : avg >= 58 ? 'A' : 'B';
};
