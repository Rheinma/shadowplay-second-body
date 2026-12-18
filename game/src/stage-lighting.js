// Stage lighting: lamp pools are wall-clipped, not circles painted
// through cover. Each pool polygon raycasts to the same walls, crates
// and curtains that clip cones and shadows, so the floor behind a
// crate stays genuinely dark — safe darkness the player can read at a
// glance. The unlit floor is deepened first, then pools are screened
// back in, so lamplight and darkness separate by value, not hue.
'use strict';
var SP = window.SP || (window.SP = {});

// Pool boundary: rays from the source, stopped at the first solid
// face or the stage edge, at the pool radius otherwise.
SP.lampPoolPolygon = function (source, level) {
  var blockers = SP.sightBlockers(level);
  var b = SP.BOUNDS, pts = [], steps = 56, i, a, d;
  for (i = 0; i < steps; i++) {
    a = (i / steps) * Math.PI * 2;
    d = SP.raycastRects(source.x, source.y, a, blockers, source.radius);
    if (d < source.radius) d = Math.max(0, d - 2); // stop before the solid face
    // Stop at the stage edge along the ray itself (clamping the point
    // would bend the segment across a blocker at the edge).
    var dx = Math.cos(a), dy = Math.sin(a);
    if (dx > 0.001) d = Math.min(d, (b.x + b.w - source.x) / dx);
    if (dx < -0.001) d = Math.min(d, (b.x - source.x) / dx);
    if (dy > 0.001) d = Math.min(d, (b.y + b.h - source.y) / dy);
    if (dy < -0.001) d = Math.min(d, (b.y - source.y) / dy);
    pts.push({ x: source.x + dx * d, y: source.y + dy * d });
  }
  return pts;
};

// Safe darkness: outside every pool, or inside a pool's radius but
// behind cover the light cannot reach. This is the same test that
// decides silhouette-vs-colour, named for the player-facing claim.
SP.pointInSafeDarkness = function (pt, sources, level) {
  return !SP.thiefIsLit(pt, sources, level);
};

SP.drawStageLighting = function (ctx, G, poolStamp) {
  var b = SP.BOUNDS;
  // Deep floor: unlit boards fall away before pools are screened in.
  ctx.fillStyle = 'rgba(3,8,14,0.36)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.globalCompositeOperation = 'screen';
  G.sources.forEach(function (s) {
    var pts = SP.lampPoolPolygon(s, G.level);
    ctx.save();
    ctx.beginPath();
    pts.forEach(function (pt, i) { i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y); });
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(poolStamp, s.x - s.radius, s.y - s.radius, s.radius * 2, s.radius * 2);
    ctx.restore();
  });
  ctx.globalCompositeOperation = 'source-over';
};
