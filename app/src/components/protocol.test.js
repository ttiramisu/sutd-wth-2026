import { describe, expect, it } from 'vitest';
import {
  buildPoseLine,
  buildSingleCommand,
  buildTrimCommand,
  buildMirrorCommand,
  buildRelaxCommand,
  buildNeutralCommand,
  buildStatusQuery,
  parseDeviceLine,
} from './protocol.js';
import { makePose } from './rig.js';

describe('line builders', () => {
  it('builds a six-angle CSV pose line', () => {
    const pose = makePose(90);
    pose.leftShoulder = 10;
    pose.rightShoulder = 20;
    pose.leftElbow = 30;
    expect(buildPoseLine(pose)).toBe('10,20,30,90,90,90\n');
  });

  it('builds single-joint, trim, mirror, relax, neutral, query commands', () => {
    expect(buildSingleCommand(3, 90)).toBe('S3 90\n');
    expect(buildTrimCommand(0, -5)).toBe('T0 -5\n');
    expect(buildMirrorCommand(true)).toBe('M1\n');
    expect(buildMirrorCommand(false)).toBe('M0\n');
    expect(buildRelaxCommand()).toBe('R\n');
    expect(buildNeutralCommand()).toBe('N\n');
    expect(buildStatusQuery()).toBe('?\n');
  });
});

describe('parseDeviceLine', () => {
  it('parses the boot status line', () => {
    const parsed = parseDeviceLine(
      '# HOMUNCULUS fw=1.0.0 joints=6 mirror=1 trims=0,-3,0,2,0,0 pca9685=ok',
    );
    expect(parsed.kind).toBe('status');
    expect(parsed.fw).toBe('1.0.0');
    expect(parsed.joints).toBe(6);
    expect(parsed.mirror).toBe(true);
    expect(parsed.trims).toEqual([0, -3, 0, 2, 0, 0]);
    expect(parsed.pca9685).toBe('ok');
  });

  it('parses errors and oks', () => {
    expect(parseDeviceLine('# ERR line too long').kind).toBe('err');
    expect(parseDeviceLine('# OK S3 90')).toEqual({ kind: 'ok', echo: 'S3 90' });
  });

  it('marks foreign lines unknown', () => {
    expect(parseDeviceLine('garbage').kind).toBe('unknown');
    expect(parseDeviceLine('').kind).toBe('unknown');
  });

  it('defaults trims to zeros when the device omits them', () => {
    const parsed = parseDeviceLine('# HOMUNCULUS joints=6 pca9685=missing');
    expect(parsed.trims).toEqual([0, 0, 0, 0, 0, 0]);
    expect(parsed.pca9685).toBe('missing');
  });
});
