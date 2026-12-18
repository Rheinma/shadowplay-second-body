// Near-miss alarm: escaping a guard whose meter nearly filled is a
// named event, not a silent reset. When a guard's peak meter reached
// the danger band (>= 0.72) and then falls back below 0.42 without a
// catch, the act records a near miss, the guard wears a NEAR MISS
// badge for three seconds, turns toward the last stimulus and stays
// wary (CAUTION) instead of forgetting — and guards within earshot
// (280px) go wary too: a near miss raises the local alarm. Debrief
// reports the count beside shadow/body seen.
'use strict';
var SP = window.SP || (window.SP = {});

SP.NEAR_MISS_PEAK = 0.72;
SP.NEAR_MISS_CLEAR = 0.42;
SP.NEAR_MISS_BADGE_FOR = 3.0;
SP.NEAR_MISS_CAUTION_FOR = 8;
SP.NEAR_MISS_ALARM_RADIUS = 280;

SP.updateNearMissAlarm = function (G, dt, events) {
  if (!G.stats) G.stats = { shadowSeen: 0, bodySeen: 0, fooled: 0, nearMiss: 0 };
  if (G.stats.nearMiss == null) G.stats.nearMiss = 0;
  G.guards.forEach(function (guard) {
    // A badge is history, not current state: once the guard is alert
    // or his meter is back in the danger band, the stale NEAR MISS
    // plate clears so ! / high ? never contradicts it.
    if (guard.state === 'alert' || guard.meter >= 0.65)
      guard.nearMissBadgeFor = 0;
    if (guard.nearMissBadgeFor > 0) guard.nearMissBadgeFor -= dt;
    guard.peakMeter = Math.max(guard.peakMeter || 0, guard.meter);
    if (guard.peakMeter >= SP.NEAR_MISS_PEAK &&
        guard.meter < SP.NEAR_MISS_CLEAR && guard.state !== 'alert') {
      guard.peakMeter = 0;
      guard.nearMissBadgeFor = SP.NEAR_MISS_BADGE_FOR;
      // He turns toward the last stimulus: the slip point is checked,
      // not forgotten the moment the meter cools.
      if (guard.stimulus) {
        guard.facing = Math.atan2(guard.stimulus.y - guard.y,
          guard.stimulus.x - guard.x);
      }
      // The scare leaves him wary: caution, never an instant reset.
      if (guard.state === 'suspicious' || guard.state === 'investigate' ||
          guard.state === 'return' || guard.state === 'search' ||
          guard.state === 'patrol') {
        guard.cautionFor = Math.max(guard.cautionFor || 0, SP.NEAR_MISS_CAUTION_FOR);
      }
      // The local alarm rises: nearby guards go wary too.
      G.guards.forEach(function (other) {
        if (other !== guard && other.state !== 'alert' &&
            SP.dist(other.x, other.y, guard.x, guard.y) <= SP.NEAR_MISS_ALARM_RADIUS) {
          other.cautionFor = Math.max(other.cautionFor || 0, SP.NEAR_MISS_CAUTION_FOR);
        }
      });
      G.stats.nearMiss++;
      if (events) events.push({ type: 'near-miss', guard: guard });
    }
  });
};
