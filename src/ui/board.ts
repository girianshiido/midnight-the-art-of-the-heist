import { SIZE, collected, gangwayOpen, hasTarget, mirrorSlash, plateArmed, primeTaken, securityDevices, securityFacing, securityOrigin, shutterOpen, type GameState, type PatrolStep, type Room, type TreasureKind } from '../core/engine';
import type { Operative } from '../core/expedition';

export type BoardFrame = {
  state: GameState;
  guards: readonly PatrolStep[];
  next: readonly PatrolStep[];
  danger: readonly number[];
  moves: readonly number[];
  beams: { camera: readonly number[]; laser: readonly number[] };
  blackout: boolean;
  scene: 'museum' | 'helix' | 'manor' | 'casino' | 'palace' | 'meridian' | 'observatory' | 'nocturne';
  operative?: Operative;
  usingPassage: boolean;
  blinking?: boolean;
};

const TILE = 100;
const EXTENT = TILE * SIZE;
const COLORS = { gold: '#e5c595', ink: '#0c141c', teal: '#9ae1d3', coral: '#ffac8c' };
const ANGLES = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 };

function center(tile: number): [number, number] {
  return [(tile % SIZE + .5) * TILE, (Math.floor(tile / SIZE) + .5) * TILE];
}

function poly(ctx: CanvasRenderingContext2D, points: readonly number[], fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  poly(ctx, [x, y - radius, x + radius, y, x, y + radius, x - radius, y], color);
}

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function floor(ctx: CanvasRenderingContext2D, tile: number, roomIndex: number, scene: BoardFrame['scene']) {
  const bank = scene === 'helix';
  const manor = scene === 'manor';
  const casino = scene === 'casino';
  const palace = scene === 'palace';
  const meridian = scene === 'meridian';
  const observatory = scene === 'observatory';
  const liner = scene === 'nocturne';
  const [x, y] = center(tile);
  const rng = random(tile * 31 + 29627);
  const light = (tile + Math.floor(tile / 5)) % 2 === 0;
  const palettes = [
    ['#2c4151', '#192a38', '#233846', '#152631'],
    ['#393d52', '#23273d', '#2a3347', '#1d2636'],
    ['#3b4548', '#222e32', '#333f42', '#1e2c32'],
    ['#423443', '#271f30', '#362c3c', '#222237'],
    ['#364153', '#202c3b', '#2b394a', '#1a2934'],
  ];
  const palette = liner ? ['#38525b', '#1d333e', '#27404b', '#172838']
    : observatory ? ['#493b56', '#232236', '#3c3048', '#201d30']
    : meridian ? ['#2d4d53', '#13232e', '#253b47', '#122633']
    : palace ? ['#543c55', '#251e38', '#493450', '#211b32']
    : casino ? ['#185340', '#142c27', '#104137', '#0c2524']
    : manor ? ['#694937', '#34251f', '#573b2b', '#30221d']
    : bank ? ['#225051', '#132a30', '#1d3b43', '#11232c'] : palettes[roomIndex % palettes.length];
  const base = ctx.createLinearGradient(x - 50, y - 50, x + 24, y + 50);
  base.addColorStop(0, palette[light ? 0 : 2]);
  base.addColorStop(1, palette[light ? 1 : 3]);
  ctx.fillStyle = base;
  ctx.fillRect(x - 50, y - 50, TILE, TILE);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 48, y - 48, 96, 96);
  ctx.clip();
  if (liner) {
    ctx.strokeStyle = '#d4c09854';
    ctx.lineWidth = 1.4;
    for (const offset of [-36, -19, 0, 19, 36]) {
      ctx.beginPath();
      ctx.moveTo(x + offset, y - 47);
      ctx.lineTo(x + offset, y + 47);
      ctx.stroke();
    }
    poly(ctx, [x - 37, y - 34, x, y - 16, x + 37, y - 34, x + 37, y - 29, x, y - 10, x - 37, y - 29], '#cbb07430');
    poly(ctx, [x - 37, y + 30, x, y + 12, x + 37, y + 30, x + 37, y + 36, x, y + 18, x - 37, y + 36], '#cbb07430');
  } else if (observatory) {
    ctx.strokeStyle = '#e5c59536';
    ctx.lineWidth = 1.2;
    for (const radius of [18, 30, 39]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
    for (let point = 0; point < 8; point++) {
      const angle = point * Math.PI / 4;
      diamond(ctx, x + Math.cos(angle) * 35, y + Math.sin(angle) * 35, 2, '#caa78574');
    }
    poly(ctx, [x - 11, y, x, y - 11, x + 11, y, x, y + 11], '#d4a97214', '#caa78550');
  } else if (palace) {
    ctx.translate(x, y);
    ctx.lineWidth = 1.35;
    poly(ctx, [-44, -30, -30, -44, 30, -44, 44, -30, 44, 30, 30, 44, -30, 44, -44, 30], '#2b213256', '#d2abcd65');
    poly(ctx, [-34, 0, 0, -34, 34, 0, 0, 34], '#241e3156', '#d9b78649');
    ctx.translate(-x, -y);
  } else if (casino) {
    ctx.translate(x, y);
    ctx.strokeStyle = '#d7b17c42';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-38, -38, 76, 76);
    poly(ctx, [-44, -33, -33, -44, -23, -44, -44, -23], '#ac826043');
    poly(ctx, [44, 33, 33, 44, 23, 44, 44, 23], '#ac826043');
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, 2 * Math.PI);
    ctx.strokeStyle = '#cc96693e';
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      diamond(ctx, Math.cos(angle) * 29, Math.sin(angle) * 29, 1.8, '#d7b17c8a');
    }
    ctx.translate(-x, -y);
  } else if (manor) {
    // Each tile alternates the direction of the parquet.
    ctx.translate(x, y);
    if (!light) ctx.rotate(Math.PI / 2);
    ctx.translate(-x, -y);
    for (const n of [-30, -10, 10, 30]) {
      ctx.fillStyle = '#21160f';
      ctx.fillRect(x - 48, y + n, 96, 1.6);
      ctx.fillStyle = '#e6ae6e32';
      ctx.fillRect(x - 48, y + n + 2, 96, 1);
    }
    for (let i = 0; i < 21; i++) {
      const row = y - 47 + rng() * 94;
      ctx.beginPath();
      ctx.moveTo(x - 51, row);
      ctx.bezierCurveTo(x - 8, row - 3, x + 24, row + 4, x + 51, row - 1);
      ctx.strokeStyle = i % 3 ? '#21140d48' : '#f7be8140';
      ctx.lineWidth = .4 + rng();
      ctx.stroke();
    }
  } else if (bank) {
    ctx.strokeStyle = '#9bcbca35';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 34, y - 34, 68, 68);
    for (const n of [-31, 31]) {
      ctx.fillStyle = '#8ed6d86e';
      ctx.fillRect(x + n - 1, y - 43, 2, 8);
      ctx.fillRect(x + n - 1, y + 35, 2, 8);
    }
  }
  for (let i = 0; i < (manor || casino || observatory || liner ? 0 : bank ? 7 : 17); i++) {
    const start = x - 76 + rng() * 145;
    ctx.beginPath();
    ctx.moveTo(start, y - 52);
    ctx.bezierCurveTo(start - rng() * 45, y - 20, start + rng() * 52, y + 8, start + 35, y + 52);
    ctx.strokeStyle = i % 4 === 0 ? '#99b3bd18' : '#0a101b43';
    ctx.lineWidth = .4 + rng() * (i % 4 ? 2.5 : .9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#090f15';
  ctx.strokeRect(x - 49.5, y - 49.5, 99, 99);
  ctx.strokeStyle = '#9b9b861b';
  ctx.strokeRect(x - 47.5, y - 47.5, 95, 95);
  for (const [dx, dy] of [[-45, -45], [45, -45], [-45, 45], [45, 45]]) {
    diamond(ctx, x + dx, y + dy, 3.2, '#c6a57550');
  }
}

function casinoShutters(ctx: CanvasRenderingContext2D, room: Room, nextTurn: number) {
  for (const shutter of room.shutters ?? []) {
    const [a, b] = shutter.between;
    const [ax, ay] = center(a);
    const [bx, by] = center(b);
    const open = shutterOpen(shutter, nextTurn);
    ctx.save();
    ctx.translate((ax + bx) / 2, (ay + by) / 2);
    if (ax !== bx) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#101614';
    ctx.fillRect(-44, -5, 88, 10);
    if (!open) {
      ctx.fillStyle = '#8b5636';
      ctx.fillRect(-36, -7, 72, 14);
      ctx.strokeStyle = '#f5cb91';
      ctx.lineWidth = 2.8;
      ctx.strokeRect(-36, -7, 72, 14);
      for (let n = -32; n <= 24; n += 8) {
        ctx.beginPath();
        ctx.moveTo(n, 6);
        ctx.lineTo(n + 7, -6);
        ctx.stroke();
      }
    }
    for (const x of [-39, 39]) {
      diamond(ctx, x, 0, 8, '#131b19');
      diamond(ctx, x, 0, 5.3, open ? '#cbedd8' : '#f5cb91');
    }
    ctx.restore();
  }
}

function linerGangways(ctx: CanvasRenderingContext2D, room: Room, state: GameState) {
  const stolen = primeTaken(room, state);
  for (const gangway of room.gangways ?? []) {
    const [a, b] = gangway.between.map(center);
    ctx.save();
    ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (a[0] !== b[0]) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#08151d';
    ctx.fillRect(-39, -7, 78, 14);
    ctx.lineWidth = 2.5;
    if (gangwayOpen(gangway, stolen)) {
      ctx.fillStyle = '#264e54';
      ctx.fillRect(-28, -11, 56, 22);
      ctx.strokeStyle = '#a8e7d8';
      ctx.strokeRect(-28, -11, 56, 22);
      for (const y of [-5, 0, 5]) {
        ctx.fillStyle = '#a8e7d8a0';
        ctx.fillRect(-27, y, 54, 1.5);
      }
    } else {
      poly(ctx, [-29, -11, -9, -11, 0, -4, 9, -11, 29, -11, 29, -5, 0, 3, -29, -5], '#663a25', '#ffc68c');
      poly(ctx, [-29, 11, -9, 11, 0, 4, 9, 11, 29, 11, 29, 5, 0, -3, -29, 5], '#663a25', '#ffc68c');
    }
    for (const x of [-35, 35]) diamond(ctx, x, 0, 4.5, '#d6bc8e');
    ctx.restore();
  }
}

function palaceMirrors(ctx: CanvasRenderingContext2D, room: Room, state: GameState) {
  room.mirrors?.forEach((mirror, index) => {
    const [x, y] = center(mirror.tile);
    const slash = mirrorSlash(mirror, index, state.mirrorsTurned);
    ctx.save();
    ctx.translate(x + 24, y - 25);
    ctx.rotate(slash ? -Math.PI / 4 : Math.PI / 4);
    ctx.lineWidth = 2.2;
    poly(ctx, [-19, -6, 19, -6, 22, 0, 19, 6, -19, 6, -22, 0], '#54496e', '#e6d9fc');
    ctx.fillStyle = '#d5c9f3';
    ctx.fillRect(-13, -2, 26, 4);
    ctx.restore();
  });
}

function manorTerrain(ctx: CanvasRenderingContext2D, room: Room) {
  for (const tile of room.shadows ?? []) {
    const [x, y] = center(tile);
    ctx.fillStyle = '#131d34d9';
    ctx.fillRect(x - 45, y - 45, 90, 90);
    ctx.strokeStyle = '#a4b7e7b5';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x - 39, y - 39, 78, 78);
    ctx.setLineDash([]);
    diamond(ctx, x - 29, y - 28, 4, '#a4b7e7');
  }
  for (const tile of room.creaks ?? []) {
    const [x, y] = center(tile);
    poly(ctx, [x + 5, y - 40, x + 40, y - 40, x + 40, y - 9], '#633922', '#efb472');
    ctx.beginPath();
    ctx.moveTo(x + 24, y - 36);
    ctx.lineTo(x + 31, y - 31);
    ctx.lineTo(x + 26, y - 27);
    ctx.lineTo(x + 36, y - 23);
    ctx.strokeStyle = '#ffdbab';
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }
  for (const tile of room.passage ?? []) {
    const [x, y] = center(tile);
    ctx.strokeStyle = '#f1dab0';
    ctx.lineWidth = 2.5;
    for (const radius of [18, 12]) {
      ctx.beginPath();
      ctx.arc(x + 19, y + 13, radius, Math.PI, 0);
      ctx.lineTo(x + 19 + radius, y + 37);
      ctx.lineTo(x + 19 - radius, y + 37);
      ctx.closePath();
      ctx.stroke();
    }
  }
}

function drawPressurePlate(ctx: CanvasRenderingContext2D, tile: number, armed: boolean, muted: boolean) {
  const [tileX, tileY] = center(tile);
  const x = tileX + 24;
  const y = tileY - 23;
  const rim = armed ? muted ? '#97e0ce' : '#ffcd80' : '#ac9ba7';
  const lift = armed ? -6 : 0;
  if (armed && !muted) glow(ctx, x, y, 34, '#d9823c60');
  oval(ctx, x, y + 3, 18, 12, '#120d19e0');
  oval(ctx, x, y + lift, 15, 11, rim);
  oval(ctx, x, y + lift, 12, 8, armed ? muted ? '#294d49' : '#723c23' : '#352e3c');
  if (armed) diamond(ctx, x, y + lift, 4, rim);
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 4);
  ctx.lineTo(x + 9, y + 4);
  ctx.stroke();
}

function wall(ctx: CanvasRenderingContext2D, x: number, y: number) {
  oval(ctx, x + 1, y + 25, 30, 11, '#080d18b0');
  ctx.lineWidth = 1;
  poly(ctx, [x - 30, y + 14, x, y + 27, x + 30, y + 14, x + 30, y + 23, x, y + 36, x - 30, y + 23], '#101925', '#8e7456');
  poly(ctx, [x, y + 1, x + 30, y + 14, x, y + 27, x - 30, y + 14], '#43505d', '#b69b74');
  poly(ctx, [x - 18, y - 29, x, y - 22, x, y + 20, x - 18, y + 12], '#414f5d', '#657582');
  poly(ctx, [x, y - 22, x + 18, y - 29, x + 18, y + 12, x, y + 20], '#1a2636', '#576171');
  for (const side of [-1, 1]) {
    for (let offset = 4; offset <= 16; offset += 4) {
      ctx.fillStyle = side < 0 ? '#a9b5b620' : '#9a815370';
      ctx.fillRect(x + side * offset, y - 23 - offset / 3, 1.4, 38);
    }
  }
  poly(ctx, [x - 23, y - 32, x, y - 41, x + 23, y - 32, x, y - 22], '#65737c', '#c4aa7d');
  poly(ctx, [x - 23, y - 32, x, y - 22, x + 23, y - 32, x + 23, y - 26, x, y - 16, x - 23, y - 26], '#4a5460', '#a8855b');
  diamond(ctx, x, y - 31, 4, '#aab4b8');
}

function door(ctx: CanvasRenderingContext2D, x: number, y: number, open: boolean) {
  const edge = open ? COLORS.teal : '#b99a69';
  glow(ctx, x, y + 13, 52, open ? '#53eab561' : '#b8963725');
  ctx.fillStyle = '#101a24';
  ctx.fillRect(x - 26, y - 24, 52, 48);
  ctx.lineWidth = 2;
  poly(ctx, [x - 26, y + 24, x - 26, y - 17, x - 16, y - 28, x + 16, y - 28, x + 26, y - 17, x + 26, y + 24],
    open ? '#123834' : '#202b32', edge);
  ctx.lineWidth = 1;
  ctx.strokeStyle = edge;
  ctx.strokeRect(x - 19, y - 15, 38, 35);
  ctx.fillStyle = edge;
  ctx.fillRect(x - 31, y + 25, 62, 1);
  ctx.fillRect(x - 35, y + 29, 70, 1);
  if (open) poly(ctx, [x, y - 9, x + 12, y + 3, x + 5, y + 3, x + 5, y + 12, x - 5, y + 12, x - 5, y + 3, x - 12, y + 3], edge);
  else {
    ctx.strokeRect(x - 4, y - 6, 8, 8);
    ctx.fillRect(x - 7, y, 14, 10);
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(x - 1, y + 3, 2, 4);
  }
  ctx.font = '600 8px system-ui';
  ctx.textAlign = 'center';
  ctx.fillStyle = edge;
  ctx.fillText('EXIT', x, y + 42);
}

function jewel(ctx: CanvasRenderingContext2D, x: number, y: number, kind: TreasureKind, target: boolean) {
  const colors: Record<TreasureKind, [string, string, string]> = {
    diamond: ['#9df4ff', '#328fba', '#e3feff'], ruby: ['#ff98a8', '#ac4161', '#ffe1dc'],
    cameo: ['#f5c2a8', '#947770', '#fff0d6'], scarab: ['#f8d78a', '#87703a', '#ffedb5'],
    idol: ['#e7bf81', '#896948', '#fae5b3'], mask: ['#ffdd9c', '#9c753d', '#fff2bf'],
    sphere: ['#efc485', '#785941', '#fff2c6'],
  };
  const [bright, shade, sparkle] = colors[kind];
  glow(ctx, x, y - 7, 42, target ? bright + '46' : bright + '25');
  oval(ctx, x, y + 20, 23, 8, '#090e18a0');
  ctx.lineWidth = 1;
  poly(ctx, [x - 20, y + 12, x, y + 19, x + 20, y + 12, x + 20, y + 19, x, y + 26, x - 20, y + 19], '#232330', shade);
  poly(ctx, [x, y + 5, x + 20, y + 12, x, y + 19, x - 20, y + 12], '#4c4a4b', bright);
  if (kind === 'diamond' || kind === 'ruby') {
    poly(ctx, [x - 18, y - 12, x - 10, y - 22, x + 10, y - 22, x + 18, y - 12, x, y + 8], bright, sparkle);
    poly(ctx, [x - 18, y - 12, x - 6, y - 12, x, y + 8], shade);
    poly(ctx, [x, y + 8, x + 6, y - 12, x + 18, y - 12], shade);
    poly(ctx, [x - 6, y - 12, x, y - 22, x + 6, y - 12], sparkle);
  } else if (kind === 'scarab' || kind === 'cameo') {
    oval(ctx, x, y - 8, 13, 16, shade);
    oval(ctx, x, y - 8, 11, 14, bright);
    if (kind === 'cameo') {
      poly(ctx, [x - 6, y + 2, x - 1, y - 4, x - 5, y - 10, x - 2, y - 17, x + 4, y - 16, x + 6, y - 9, x + 2, y - 4, x + 6, y + 2], sparkle);
    } else {
      poly(ctx, [x - 9, y - 10, x, y - 16, x + 9, y - 10, x + 8, y - 4, x, y + 4, x - 8, y - 4], shade);
      poly(ctx, [x, y - 14, x + 2, y - 6, x, y + 4, x - 2, y - 6], sparkle);
    }
  } else if (kind === 'sphere') {
    oval(ctx, x, y - 10, 14, 14, '#1d2241');
    oval(ctx, x - 2, y - 12, 9, 9, '#819bd5');
    ctx.strokeStyle = bright;
    ctx.lineWidth = 2.4;
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      ctx.beginPath();
      ctx.ellipse(x, y - 10, 20, 7.5, angle, 0, 2 * Math.PI);
      ctx.stroke();
    }
    diamond(ctx, x - 4, y - 14, 3.5, sparkle);
    poly(ctx, [x - 3, y + 3, x + 3, y + 3, x + 7, y + 13, x - 7, y + 13], shade, bright);
  } else if (kind === 'mask') {
    poly(ctx, [x - 16, y - 19, x - 5, y - 16, x, y - 23, x + 5, y - 16, x + 16, y - 19, x + 12, y - 3, x, y + 5, x - 12, y - 3], bright, sparkle);
    poly(ctx, [x - 11, y - 11, x - 2, y - 8, x - 7, y - 5], shade);
    poly(ctx, [x + 11, y - 11, x + 2, y - 8, x + 7, y - 5], shade);
  } else {
    poly(ctx, [x - 14, y + 6, x - 9, y - 9, x - 4, y - 9, x - 4, y - 19, x + 1, y - 23, x + 7, y - 18, x + 6, y - 9, x + 10, y - 7, x + 13, y + 6], bright, sparkle);
    poly(ctx, [x + 1, y - 17, x + 6, y - 12, x + 6, y - 7, x + 12, y + 6, x + 4, y + 6], shade);
  }
  if (target) {
    diamond(ctx, x + 24, y - 24, 4, sparkle);
    diamond(ctx, x - 25, y - 21, 2, sparkle);
  }
}

function pawn(ctx: CanvasRenderingContext2D, x: number, y: number, facing?: PatrolStep['facing'], operative?: Operative, silver = false) {
  const isSwitch = operative === 'switch';
  const isMoth = operative === 'moth';
  const isForger = operative === 'forger';
  const isGuard = facing !== undefined;
  const trim = isGuard ? (silver ? '#e2e8ee' : '#f3a681') : isSwitch ? '#c1e3ff' : isMoth ? '#ead5f6' : isForger ? '#ffe4b2' : '#a9f3e5';
  const shadow = isGuard ? (silver ? '#272c43' : '#431f2c') : isSwitch ? '#211e48' : isMoth ? '#2b183b' : isForger ? '#311d35' : '#162d38';
  const fabric = isGuard ? (silver ? '#515c77' : '#69434b') : isSwitch ? '#3d4479' : isMoth ? '#6d4a73' : isForger ? '#69445f' : '#304e5a';
  oval(ctx, x, y + 24, 24, 10, '#0b1118bb');
  oval(ctx, x, y + 23, 20, 7, isGuard ? '#e878684b' : '#75f8e477');
  oval(ctx, x, y + 21, 17, 5, COLORS.ink);
  ctx.lineWidth = 1.3;
  poly(ctx, [x - 21, y + 19, x - 15, y - 3, x - 8, y - 10, x + 8, y - 10, x + 15, y - 3, x + 21, y + 19, x, y + 25], shadow, trim);
  poly(ctx, [x - 15, y - 3, x - 8, y - 10, x, y + 3, x - 5, y + 18, x - 18, y + 18], fabric);
  poly(ctx, [x + 8, y - 10, x + 15, y - 3, x + 18, y + 18, x + 7, y + 19, x, y + 3], '#1b2634');
  oval(ctx, x, y - 12, 8, 11, isGuard ? '#aa7864' : '#8db7b0');
  poly(ctx, [x - 8, y - 10, x + 8, y - 10, x + 4, y - 5, x - 4, y - 5], '#192630');
  if (isSwitch) {
    poly(ctx, [x - 13, y - 5, x - 15, y - 22, x - 3, y - 31, x + 6, y - 28, x + 14, y - 17, x + 12, y - 6, x, y - 2], shadow, trim);
    poly(ctx, [x - 10, y - 16, x + 10, y - 16, x + 6, y - 11, x - 6, y - 11], '#9bccff');
  } else if (isMoth) {
    poly(ctx, [x - 16, y - 9, x - 13, y - 24, x - 6, y - 31, x, y - 28, x + 6, y - 31, x + 13, y - 24, x + 16, y - 9, x, y - 3], shadow, trim);
    poly(ctx, [x - 11, y - 20, x - 1, y - 14, x - 9, y - 13], trim);
    poly(ctx, [x + 11, y - 20, x + 1, y - 14, x + 9, y - 13], trim);
  } else if (isForger) {
    oval(ctx, x, y - 22, 18, 8, shadow);
    poly(ctx, [x - 12, y - 23, x + 13, y - 23, x + 9, y - 12, x, y - 5, x - 9, y - 12], trim);
    poly(ctx, [x - 9, y - 19, x - 1, y - 16, x - 7, y - 15], shadow);
    poly(ctx, [x + 9, y - 19, x + 1, y - 16, x + 7, y - 15], shadow);
  } else {
    poly(ctx, [x - 18, y - 15, x - 10, y - 20, x - 8, y - 29, x + 8, y - 29, x + 10, y - 20, x + 18, y - 15, x + 12, y - 13, x - 12, y - 13], shadow, trim);
    poly(ctx, [x - 9, y - 21, x + 9, y - 21, x + 11, y - 18, x - 11, y - 18], trim);
  }
  if (!isGuard) {
    poly(ctx, [x - 8, y - 4, x + 2, y, x + 10, y - 5, x + 6, y + 5, x - 3, y + 8], trim);
    diamond(ctx, x, y + 34, 3.8, trim);
  } else {
    diamond(ctx, x + 6, y + 4, 3.4, trim);
    if (silver) diamond(ctx, x - 6, y + 4, 3.4, trim);
    arrow(ctx, x, y, facing, 37, trim, 8);
  }
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, facing: PatrolStep['facing'], distance: number, color: string, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ANGLES[facing]);
  poly(ctx, [0, -distance - size, size, -distance + 3, 0, -distance, -size, -distance + 3], color, '#0e1722');
  ctx.restore();
}

function interpolate(from: number, to: number, ratio: number): [number, number] {
  const [a, b] = center(from);
  const [x, y] = center(to);
  return [a + (x - a) * ratio, b + (y - b) * ratio];
}

export class Board {
  private floorLayer = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private room?: Room;
  private frame?: BoardFrame;
  private animation?: number;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => {
      if (this.frame && this.room) this.paint(this.room, this.frame, this.frame, 1);
    }).observe(canvas);
  }

  update(room: Room, roomIndex: number, frame: BoardFrame, animated: boolean) {
    if (this.animation !== undefined) cancelAnimationFrame(this.animation);
    const previous = this.room === room && animated ? this.frame : undefined;
    if (this.room !== room) {
      this.floorLayer.width = this.floorLayer.height = 1000;
      const ctx = this.floorLayer.getContext('2d')!;
      ctx.scale(2, 2);
      for (let tile = 0; tile < SIZE * SIZE; tile++) floor(ctx, tile, roomIndex, frame.scene);
      this.room = room;
    }
    this.frame = frame;
    if (!previous || document.hidden) {
      this.paint(room, frame, frame, 1);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / 160);
      this.paint(room, previous, frame, 1 - (1 - elapsed) ** 3);
      if (elapsed < 1 && !document.hidden) this.animation = requestAnimationFrame(tick);
    };
    this.animation = requestAnimationFrame(tick);
  }

  private paint(room: Room, previous: BoardFrame, frame: BoardFrame, ratio: number) {
    const { ctx } = this;
    const pixels = Math.max(1, Math.round(this.canvas.clientWidth * Math.min(2, devicePixelRatio || 1)));
    if (this.canvas.width !== pixels) this.canvas.width = this.canvas.height = pixels;
    ctx.setTransform(pixels / EXTENT, 0, 0, pixels / EXTENT, 0, 0);
    ctx.drawImage(this.floorLayer, 0, 0, EXTENT, EXTENT);

    if (room.manor) manorTerrain(ctx, room);
    const playing = frame.state.status === 'playing';
    const plates = room.pressurePlates?.map(plate => ({
      tile: plate.tile, armed: playing && plateArmed(plate, frame.state.turn + 1),
    }));
    const softstep = Boolean(frame.state.kit?.softstep);
    if (playing) {
      for (const tile of frame.danger) {
        const [x, y] = center(tile);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 47, y - 47, 94, 94);
        ctx.clip();
        ctx.fillStyle = '#a143435a';
        ctx.fillRect(x - 47, y - 47, 94, 94);
        ctx.strokeStyle = '#ffa38b40';
        ctx.lineWidth = 2;
        for (let n = -90; n < 100; n += 11) {
          ctx.beginPath();
          ctx.moveTo(x + n, y + 49);
          ctx.lineTo(x + n + 96, y - 49);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#ef9d85b0';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(x - 47, y - 47, 94, 94);
      }

      const beamTiles = new Set(frame.beams.laser);
      for (const tile of new Set(frame.beams.camera)) {
        const [x, y] = center(tile);
        ctx.fillStyle = '#895bb858';
        ctx.fillRect(x - 43, y - 43, 86, 86);
        ctx.strokeStyle = '#e0b0ff';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([2, 5]);
        ctx.strokeRect(x - 43, y - 43, 86, 86);
        ctx.setLineDash([]);
      }
      for (const tile of beamTiles) {
        const [x, y] = center(tile);
        ctx.fillStyle = '#4bc7ea40';
        ctx.fillRect(x - 46, y - 46, 92, 92);
        ctx.strokeStyle = '#8fe8ff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x - 46, y - 46, 92, 92);
        ctx.beginPath();
        ctx.moveTo(x - 43, y + 34);
        ctx.lineTo(x + 43, y + 34);
        ctx.stroke();
        diamond(ctx, x, y + 34, 4, '#a9f4ff');
      }

      for (const tile of frame.moves) {
        if (!softstep && plates?.some(plate => plate.armed && plate.tile === tile)) continue;
        if (!frame.blinking && (frame.next.some(guard => tile === guard.tile) || frame.danger.includes(tile)
          || frame.beams.camera.includes(tile) || beamTiles.has(tile))) continue;
        const [x, y] = center(tile);
        glow(ctx, x, y, 50, frame.blinking ? '#e5c5952b' : '#7fdac22b');
        ctx.strokeStyle = frame.blinking ? COLORS.gold : '#8edaca75';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 45, y - 45, 90, 90);
        diamond(ctx, x, y + 39, 3.3, frame.blinking ? COLORS.gold : COLORS.teal);
      }
    }
    for (const plate of plates ?? []) drawPressurePlate(ctx, plate.tile, plate.armed, softstep);

    if (room.casino) casinoShutters(ctx, room, (ratio < .8 ? previous.state.turn : frame.state.turn) + 1);
    if (room.gangways?.length) linerGangways(ctx, room, frame.state);

    if (room.mirrors?.length) palaceMirrors(ctx, room, frame.state);

    const stage = frame.state.coreStage ?? 0;
    for (const device of securityDevices(room, stage)) {
      if (device.kind === 'camera' && device.track?.length) {
        ctx.save();
        ctx.strokeStyle = '#dbbd8473';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        device.track.forEach((tile, index) => {
          const [x, y] = center(tile);
          if (index === 0) ctx.moveTo(x + 27, y - 29);
          else ctx.lineTo(x + 27, y - 29);
        });
        ctx.stroke();
        ctx.restore();
      }
      const [x, y] = center(securityOrigin(device, frame.state.turn + 1));
      const facing = frame.blackout ? null : securityFacing(device, frame.state.turn + 1);
      const edge = facing ? device.kind === 'camera' ? '#e5b7ff' : '#9debff' : '#809999';
      ctx.lineWidth = 1.5;
      if (facing) glow(ctx, x + 27, y - 29, 22, edge + '63');
      poly(ctx, [x + 16, y - 29, x + 27, y - 40, x + 38, y - 29, x + 27, y - 18], '#17262e', edge);
      if (facing) arrow(ctx, x + 27, y - 29, facing, 3, edge, 5);
      else diamond(ctx, x + 27, y - 29, 2.4, edge);
    }
    if (room.relay !== undefined) {
      const [x, y] = center(room.relay);
      const edge = frame.state.relayOff ? '#93a4a8' : '#ffe1a0';
      if (!frame.state.relayOff) glow(ctx, x, y + 29, 32, '#f2c86c66');
      poly(ctx, [x - 15, y + 24, x + 15, y + 24, x + 11, y + 38, x - 11, y + 38], '#21404a', edge);
      for (const dx of [-7, 0, 7]) diamond(ctx, x + dx, y + 31, 2.3, edge);
    }
    room.core?.terminals.forEach((tile, index) => {
      const [x, y] = center(tile);
      const ready = index === stage;
      const edge = ready ? '#8fe8ff' : '#718993';
      if (ready) glow(ctx, x, y + 24, 43, '#55cae47c');
      ctx.lineWidth = ready ? 2.5 : 1.5;
      poly(ctx, [x - 26, y + 21, x - 18, y + 10, x + 18, y + 10, x + 26, y + 21, x + 21, y + 41, x - 21, y + 41], '#102533', edge);
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = edge;
      ctx.fillText(index < stage ? '✓' : String(index + 1), x, y + 32);
    });
    for (const tile of room.walls) wall(ctx, ...center(tile));
    door(ctx, ...center(room.exit), hasTarget(room, frame.state));
    const bag = collected(room, frame.state);
    for (const item of room.treasures) {
      if (frame.state.replicaTile === item.tile) {
        const [x, y] = center(item.tile);
        ctx.globalAlpha = .55;
        jewel(ctx, x, y, item.kind, false);
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2;
        poly(ctx, [x - 26, y - 33, x - 19, y - 26, x - 26, y - 19, x - 33, y - 26], '#262034', '#eddcb2');
        continue;
      }
      if (!bag.includes(item)) {
        const [x, y] = center(item.tile);
        const sealed = room.core && stage < 2;
        if (sealed) ctx.globalAlpha = .45;
        jewel(ctx, x, y, item.kind, Boolean(item.target || room.allLoot));
        if (sealed) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#9eeaff';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(x, y, 35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      else if (ratio < 1 && !collected(room, previous.state).includes(item)) {
        const [x, y] = center(item.tile);
        ctx.globalAlpha = 1 - ratio;
        for (let i = 0; i < 7; i++) {
          const angle = i * Math.PI * 2 / 7;
          diamond(ctx, x + Math.cos(angle) * ratio * 45, y + Math.sin(angle) * ratio * 45, 3, COLORS.gold);
        }
        ctx.globalAlpha = 1;
      }
    }

    if (playing) frame.next.forEach((guard, index) => {
      const [x, y] = center(guard.tile);
      const color = index ? '#e2e8ee' : COLORS.coral;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(index ? [3, 5] : [6, 5]);
      ctx.strokeRect(x - 41, y - 41, 82, 82);
      ctx.setLineDash([]);
      arrow(ctx, x, y, guard.facing, 37, color, 8);
      poly(ctx, [x - 6, y - 2, x, y - 8, x + 6, y - 2, x, y + 4], color);
    });
    const player = frame.usingPassage ? center(ratio < .5 ? previous.state.player : frame.state.player)
      : interpolate(previous.state.player, frame.state.player, ratio);
    if (frame.usingPassage) ctx.globalAlpha = Math.abs(ratio * 2 - 1);
    if ((frame.state.kit?.smoke ?? 0) > 1) glow(ctx, ...player, 48, '#9ae1d38c');
    if ((frame.state.kit?.jam ?? 0) > 1) glow(ctx, ...player, 49, '#99b5f991');
    if (frame.state.kit?.softstep) glow(ctx, ...player, 43, '#d7abe06c');
    pawn(ctx, ...player, undefined, frame.operative);
    ctx.globalAlpha = 1;
    frame.guards.forEach((guard, index) => {
      const prior = previous.guards[index] ?? guard;
      pawn(ctx, ...interpolate(prior.tile, guard.tile, ratio), guard.facing, undefined, index > 0);
    });
  }
}
