// Near-miss alarm: escaping a guard whose meter nearly filled is a
// named event, not a silent reset. When a guard's peak meter reached
// the danger band (>= 0.75) and then falls back below 0.35 without a
// catch, the act records a near miss, the guard wears a NEAR MISS
// badge for a few seconds and stays wary (CAUTION) instead of
// forgetting. Debrief reports the count beside shadow/body seen.
'use strict';
var SP = window.SP || (window.SP = {});

SP.NEAR_MISS_PEAK = 0.75;
SP.NEAR_MISS_CLEAR = 0.35;

SP.updateNearMissAlarm = function (G, dt, events) {
  if (!G.stats) G.stats = { shadowSeen: 0, bodySeen: 0, fooled: 0, nearMiss: 0 };
  if (G.stats.nearMiss == null) G.stats.nearMiss = 0;
  G.guards.forEach(function (guard) {
    if (guard.nearMissBadgeFor > 0) guard.nearMissBadgeFor -= dt;
    guard.peakMeter = Math.max(guard.peakMeter || 0, guard.meter);
    if (guard.peakMeter >= SP.NEAR_MISS_PEAK &&
        guard.meter < SP.NEAR_MISS_CLEAR && guard.state !== 'alert') {
      guard.peakMeter = 0;
      guard.nearMissBadgeFor = 2.5;
      // The scare leaves him wary: caution, never an instant reset.
      if (guard.state === 'suspicious' || guard.state === 'investigate' ||
          guard.state === 'return' || guard.state === 'search') {
        guard.cautionFor = Math.max(guard.cautionFor || 0, 6);
      }
      G.stats.nearMiss++;
      if (events) events.push({ type: 'near-miss', guard: guard });
    }
  });
};
