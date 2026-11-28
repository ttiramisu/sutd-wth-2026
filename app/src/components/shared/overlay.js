// ============================================================
// HOMUNCULUS — CAMERA OVERLAY DRAWING
// ============================================================
// Draws the human skeleton (and optionally the target-joint dust)
// onto a canvas layered over the webcam feed. Points are the ten
// named landmarks produced by rig.js, in normalized [0..1] coords —
// the caller decides whether the display is mirrored (CSS handles
// the flip; coordinates stay the same).

import { BONES } from '../config.js';

export function drawSkeleton(
  ctx,
  points,
  {
    width,
    height,
    color = '#35d0c2',
    lineWidth = 4,
    dim = false,
  } = {},
) {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);
  if (!points) return; // clear last skeleton, leave the video visible
  ctx.save();
  ctx.globalAlpha = dim ? 0.4 : 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  // a stub head so the silhouette reads as a person
  const ls = points.leftShoulder;
  const rs = points.rightShoulder;
  if (ls && rs) {
    const mx = (ls.x + rs.x) / 2;
    const my = (ls.y + rs.y) / 2;
    const w = Math.hypot(rs.x - ls.x, rs.y - ls.y) || 0.1;
    ctx.beginPath();
    ctx.arc(mx * width, (my - w * 0.55) * height, w * 0.32 * width, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.beginPath();
  for (const [aName, bName] of BONES) {
    const a = points[aName];
    const b = points[bName];
    if (!a || !b) continue;
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
  }
  ctx.stroke();

  // joints
  ctx.fillStyle = color;
  for (const p of Object.values(points)) {
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, lineWidth * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
