// ============================================================
// HOMUNCULUS — PUPPET SVG (the on-screen body)
// ============================================================
// A cursor-ward twin of the physical marionette, rendered with the
// exact same six joint angles the firmware receives. One renderer,
// three jobs: hero idle animation, Learn mode's ghost target, and the
// live preview in Mirror and Studio.
//
// Geometry is a pure function (exported, unit-tested): the marionette
// faces you, arms sweep in the frontal plane like a real string
// puppet, legs lift with a little foreshortening to imply depth.

import { ANGLE_KEYS } from '../rig.js';

// viewbox 200 x 280
const HEAD = { x: 100, y: 34, r: 12 };
const NECK = { x: 100, y: 46 };
const HIP_CENTER = { x: 100, y: 118 };
const SHOULDER = { left: { x: 74, y: 58 }, right: { x: 126, y: 58 } };
const HIP = { left: { x: 82, y: 118 }, right: { x: 118, y: 118 } };
const UPPER_ARM = 42;
const FOREARM = 40;
const THIGH = 48;
const MAX_LEG_SWEEP_DEG = 75;

const rad = (deg) => (deg * Math.PI) / 180;

// rotate a vector by gamma radians (screen coords, y down)
function rot(x, y, gamma) {
  const c = Math.cos(gamma);
  const s = Math.sin(gamma);
  return { x: x * c - y * s, y: x * s + y * c };
}

// Compute every landmark of the puppet from a six-angle pose.
// side: 'left' | 'right' (screen space: left = negative x offsets).
function limbForSide(pose, side) {
  const sideSign = side === 'left' ? -1 : 1;
  const pivot = SHOULDER[side];

  // Shoulder sweep: 0° = arm hanging, 90° = horizontal, 180° overhead.
  const a = rad(pose[`${side}Shoulder`]);
  const upperDir = { x: sideSign * Math.sin(a), y: Math.cos(a) };
  const elbow = {
    x: pivot.x + upperDir.x * UPPER_ARM,
    y: pivot.y + upperDir.y * UPPER_ARM,
  };

  // Elbow fold: 180° = straight limb; folding swings the forearm
  // back toward the head.
  const phi = rad(180 - pose[`${side}Elbow`]);
  const foreDir = rot(upperDir.x, upperDir.y, -phi * sideSign);
  const hand = {
    x: elbow.x + foreDir.x * FOREARM,
    y: elbow.y + foreDir.y * FOREARM,
  };

  // Leg lift: hip 180 = standing; lift raises the leg (capped sweep,
  // foreshortened thigh to suggest a forward kick in depth).
  const liftDeg = 180 - pose[`${side}Hip`];
  const sweep = Math.min(MAX_LEG_SWEEP_DEG, Math.max(0, liftDeg));
  const l = rad(sweep);
  const thighLen = THIGH * (0.78 + 0.22 * Math.cos(l));
  const hipPivot = HIP[side];
  const foot = {
    x: hipPivot.x + sideSign * Math.sin(l) * thighLen,
    y: hipPivot.y + Math.cos(l) * thighLen,
  };

  return { shoulder: pivot, elbow, hand, hip: hipPivot, foot };
}

// Full geometry map from a pose object. Missing angles default to 90.
export function puppetGeometry(pose) {
  const safe = {};
  for (const key of ANGLE_KEYS) safe[key] = pose?.[key] ?? 90;
  return {
    head: HEAD,
    neck: NECK,
    hipCenter: HIP_CENTER,
    left: limbForSide(safe, 'left'),
    right: limbForSide(safe, 'right'),
  };
}

export default function PuppetSVG({
  pose,
  ghost = false,
  showStrings = !ghost,
  className = '',
  label,
}) {
  const g = puppetGeometry(pose);
  const stroke = ghost ? 'var(--ghost, #e8e3d5)' : 'var(--bone, #e8e3d5)';
  const synapse = ghost ? 'var(--ghost, #e8e3d5)' : 'var(--synapse, #35d0c2)';
  const strokeOpacity = ghost ? 0.35 : 1;
  const strokeWidth = ghost ? 5 : 6;
  const lineProps = {
    stroke,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
    opacity: strokeOpacity,
  };

  return (
    <svg
      viewBox="0 0 200 280"
      className={`puppet-svg ${className}`}
      role="img"
      aria-label={label ?? 'Homunculus puppet'}
    >
      {showStrings && (
        <g stroke={stroke} strokeWidth="1.4" opacity="0.35">
          <line x1="20" y1="12" x2="180" y2="12" />
          <line x1="100" y1="12" x2={g.head.x} y2={g.head.y - g.head.r} />
          <line x1="26" y1="12" x2={g.left.hand.x} y2={g.left.hand.y} />
          <line x1="174" y1="12" x2={g.right.hand.x} y2={g.right.hand.y} />
        </g>
      )}
      {/* head */}
      <circle
        cx={g.head.x}
        cy={g.head.y}
        r={g.head.r}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        opacity={strokeOpacity}
      />
      <circle cx={g.head.x + 4} cy={g.head.y - 4} r="3" fill={synapse} opacity={ghost ? 0.3 : 0.9} />
      {/* torso */}
      <line x1={g.neck.x} y1={g.neck.y} x2={g.hipCenter.x} y2={g.hipCenter.y} {...lineProps} />
      <line x1={g.left.shoulder.x} y1={g.left.shoulder.y} x2={g.right.shoulder.x} y2={g.right.shoulder.y} {...lineProps} />
      <line x1={g.left.hip.x} y1={g.left.hip.y} x2={g.right.hip.x} y2={g.right.hip.y} {...lineProps} />
      {/* limbs */}
      <path d={`M ${g.left.shoulder.x} ${g.left.shoulder.y} L ${g.left.elbow.x} ${g.left.elbow.y} L ${g.left.hand.x} ${g.left.hand.y}`} {...lineProps} />
      <path d={`M ${g.right.shoulder.x} ${g.right.shoulder.y} L ${g.right.elbow.x} ${g.right.elbow.y} L ${g.right.hand.x} ${g.right.hand.y}`} {...lineProps} />
      <line x1={g.left.hip.x} y1={g.left.hip.y} x2={g.left.foot.x} y2={g.left.foot.y} {...lineProps} />
      <line x1={g.right.hip.x} y1={g.right.hip.y} x2={g.right.foot.x} y2={g.right.foot.y} {...lineProps} />
      {/* synapses at the joints */}
      <g fill={synapse} opacity={ghost ? 0.3 : 1}>
        <circle cx={g.left.elbow.x} cy={g.left.elbow.y} r="4.5" />
        <circle cx={g.right.elbow.x} cy={g.right.elbow.y} r="4.5" />
        <circle cx={g.left.hip.x} cy={g.left.hip.y} r="4.5" />
        <circle cx={g.right.hip.x} cy={g.right.hip.y} r="4.5" />
      </g>
    </svg>
  );
}
