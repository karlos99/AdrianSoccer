import * as pc from 'playcanvas';
import type { StadiumId, TimeOfDay, WeatherType } from '../types/game';

export const PITCH_HALF_W = 24; // X: -24 to +24 (48 units wide, goals on left & right)
export const PITCH_HALF_D = 15; // Z: -15 to +15 (30 units deep)
export const GOAL_HALF_WIDTH = 4.0; // Z: -4.0 to +4.0 (wider arcade goal mouth!)
export const GOAL_HEIGHT = 2.8;
export const GOAL_DEPTH = 2.4;

export function colorFromHex(hex: string): pc.Color {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return new pc.Color(r, g, b, 1);
}

export function makeFlatMaterial(hex: string, emissiveHex?: string, opacity = 1): pc.StandardMaterial {
  const mat = new pc.StandardMaterial();
  mat.diffuse = colorFromHex(hex);
  if (emissiveHex) {
    mat.emissive = colorFromHex(emissiveHex);
  }
  mat.shininess = 8;
  if (opacity < 1) {
    mat.opacity = opacity;
    mat.blendType = pc.BLEND_NORMAL;
    mat.depthWrite = false;
  }
  mat.update();
  return mat;
}

export function makeCanvasTexture(
  device: pc.GraphicsDevice,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  repeatU = false,
  repeatV = false
): pc.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);

  const tex = new pc.Texture(device, {
    width,
    height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_NEAREST,
    magFilter: pc.FILTER_NEAREST,
    addressU: repeatU ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: repeatV ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE
  });
  tex.setSource(canvas);
  return tex;
}

export function makeSoccerBallTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 64, 32, (ctx) => {
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, 64, 32);

    // Subtle panel seams
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 1;
    for (let x = 0; x < 64; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 32);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(64, 16);
    ctx.stroke();

    // Crisp black pentagons
    const drawPent = (cx: number, cy: number, r: number) => {
      ctx.fillStyle = '#14171c';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    drawPent(8, 8, 4.2);
    drawPent(24, 24, 4.2);
    drawPent(40, 8, 4.2);
    drawPent(56, 24, 4.2);
    drawPent(32, 0, 3.6);
    drawPent(0, 32, 3.6);
    drawPent(64, 32, 3.6);
  });
}

function makePitchTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 512, 320, (ctx) => {
    // Rich alternating mowed stripes with subtle cross-cut checkerboard
    const stripesX = 12;
    const sw = 512 / stripesX;
    for (let i = 0; i < stripesX; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2b8f31' : '#3cb53d';
      ctx.fillRect(Math.floor(i * sw), 0, Math.ceil(sw), 320);
      // Subtle horizontal mow bands
      for (let j = 0; j < 6; j++) {
        if ((i + j) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
          ctx.fillRect(Math.floor(i * sw), Math.floor((j * 320) / 6), Math.ceil(sw), Math.ceil(320 / 6));
        }
      }
    }

    // Lush pixel grass blades & subtle turf grain
    for (let y = 0; y < 320; y += 3) {
      for (let x = 0; x < 512; x += 3) {
        const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
        if (hash < 44) {
          ctx.fillStyle = 'rgba(180,255,140,0.09)';
          ctx.fillRect(x, y, 2, 2);
        } else if (hash > 218) {
          ctx.fillStyle = 'rgba(10,55,15,0.12)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    // Crisp white pitch lines
    ctx.strokeStyle = '#f6fcf6';
    ctx.lineWidth = 4;
    const padX = 24;
    const padY = 20;
    const pw = 512 - padX * 2;
    const ph = 320 - padY * 2;

    // Outer touchline & goal lines
    ctx.strokeRect(padX, padY, pw, ph);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(256, padY);
    ctx.lineTo(256, 320 - padY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 160, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f6fcf6';
    ctx.beginPath();
    ctx.arc(256, 160, 4, 0, Math.PI * 2);
    ctx.fill();

    // Left & right penalty boxes
    ctx.strokeRect(padX, 76, 72, 168);
    ctx.strokeRect(512 - padX - 72, 76, 72, 168);

    // Goal areas
    ctx.strokeRect(padX, 112, 30, 96);
    ctx.strokeRect(512 - padX - 30, 112, 30, 96);

    // Penalty spots
    ctx.beginPath();
    ctx.arc(padX + 52, 160, 3.2, 0, Math.PI * 2);
    ctx.arc(512 - padX - 52, 160, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arcs ("D")
    ctx.beginPath();
    ctx.arc(padX + 52, 160, 34, -0.82, 0.82);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(512 - padX - 52, 160, 34, Math.PI - 0.82, Math.PI + 0.82);
    ctx.stroke();

    // Corner arcs
    const cr = 11;
    ctx.beginPath();
    ctx.arc(padX, padY, cr, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512 - padX, padY, cr, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(padX, 320 - padY, cr, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512 - padX, 320 - padY, cr, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  });
}

function makeGoalNetTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(
    device,
    32,
    32,
    (ctx) => {
      ctx.clearRect(0, 0, 32, 32);
      ctx.strokeStyle = 'rgba(245, 250, 255, 0.88)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 32; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 32);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(32, i);
        ctx.stroke();
      }
    },
    true,
    true
  );
}

function makeCrowdTexture(device: pc.GraphicsDevice, paletteOverride?: string[], concreteHex = '#384152'): pc.Texture {
  return makeCanvasTexture(device, 256, 96, (ctx) => {
    ctx.fillStyle = concreteHex;
    ctx.fillRect(0, 0, 256, 96);

    const shirtPalette = paletteOverride ?? [
      '#f7d117', '#009b3a', '#e63946', '#ffffff',
      '#2ec4b6', '#ff9f1c', '#3a86ff', '#d62828',
      '#74acdf', '#c8102e', '#f36c21'
    ];
    const skinPalette = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#5c3824'];
    const hairPalette = ['#141414', '#3b281e', '#6b4423', '#c8a165'];

    for (let row = 0; row < 8; row++) {
      const yBase = row * 12;
      // Concrete step lip
      ctx.fillStyle = row % 2 === 0 ? '#5c6678' : '#4f596b';
      ctx.fillRect(0, yBase + 9, 256, 3);

      for (let col = 0; col < 48; col++) {
        // Vertical concrete aisles
        if (col === 15 || col === 16 || col === 31 || col === 32) {
          ctx.fillStyle = '#6f798c';
          ctx.fillRect(col * 5 + 1, yBase, 5, 12);
          continue;
        }
        const x = col * 5 + 2;
        const seed = (row * 17 + col * 13) % 100;
        const shirt = shirtPalette[(row * 7 + col * 3) % shirtPalette.length];
        const skin = skinPalette[(row * 3 + col) % skinPalette.length];
        const hair = hairPalette[(row + col * 5) % hairPalette.length];

        // Torso
        ctx.fillStyle = shirt;
        ctx.fillRect(x, yBase + 5, 4, 5);
        // Occasional raised arms cheering
        if (seed > 78) {
          ctx.fillStyle = skin;
          ctx.fillRect(x - 1, yBase + 2, 1, 4);
          ctx.fillRect(x + 4, yBase + 2, 1, 4);
        }
        // Head + hair
        ctx.fillStyle = skin;
        ctx.fillRect(x + 1, yBase + 2, 2, 3);
        ctx.fillStyle = hair;
        ctx.fillRect(x + 1, yBase + 1, 2, 1);
      }
    }
  });
}

function makeFloodlightTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 32, 16, (ctx) => {
    ctx.fillStyle = '#2d3540';
    ctx.fillRect(0, 0, 32, 16);
    for (let y = 2; y < 14; y += 4) {
      for (let x = 2; x < 30; x += 4) {
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(x, y, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  });
}

function makeAdBoardTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 512, 32, (ctx) => {
    const blocks = [
      { bg: '#8a1538', fg: '#ffd166', text: "ADRIAN'S CUP" },
      { bg: '#1a365d', fg: '#ffffff', text: 'ADRIAN SOCCER' },
      { bg: '#009b3a', fg: '#f7d117', text: 'PIXEL SPORTS' },
      { bg: '#f8f9fa', fg: '#8a1538', text: 'GOAL! GOAL!' },
      { bg: '#e63946', fg: '#ffe066', text: '32 NATIONS' },
      { bg: '#161a24', fg: '#ffcf33', text: 'KICK OFF!' }
    ];
    const bw = 512 / blocks.length;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    blocks.forEach((b, i) => {
      const x = i * bw;
      ctx.fillStyle = b.bg;
      ctx.fillRect(x, 0, bw + 1, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, 0, bw + 1, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, 29, bw + 1, 3);
      ctx.fillStyle = b.fg;
      ctx.fillText(b.text, x + bw / 2, 16);
    });
  });
}

function makeSkyTexture(device: pc.GraphicsDevice, timeOfDay: TimeOfDay): pc.Texture {
  return makeCanvasTexture(device, 64, 64, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    if (timeOfDay === 'DAY') {
      grad.addColorStop(0.0, '#1e88e5');
      grad.addColorStop(0.55, '#5bb5f5');
      grad.addColorStop(1.0, '#c8ecff');
    } else if (timeOfDay === 'DUSK') {
      grad.addColorStop(0.0, '#10203d');
      grad.addColorStop(0.42, '#284b7a');
      grad.addColorStop(0.75, '#7a5a7a');
      grad.addColorStop(1.0, '#e3976e');
    } else {
      grad.addColorStop(0.0, '#040814');
      grad.addColorStop(0.5, '#0a1428');
      grad.addColorStop(1.0, '#162442');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    if (timeOfDay === 'NIGHT' || timeOfDay === 'DUSK') {
      const starAlpha = timeOfDay === 'NIGHT' ? 0.9 : 0.45;
      ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
      const stars: [number, number][] = [
        [6, 5], [14, 12], [22, 4], [31, 9], [42, 6], [52, 13], [58, 5],
        [9, 20], [27, 18], [46, 19], [19, 26], [38, 24]
      ];
      for (const [sx, sy] of stars) {
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
    if (timeOfDay === 'NIGHT') {
      // Crisp pixel moon
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(50, 8, 5, 5);
      ctx.fillStyle = '#e6dfb8';
      ctx.fillRect(51, 9, 2, 2);
    } else if (timeOfDay === 'DAY') {
      // Crisp pixel sun
      ctx.fillStyle = '#fff3a1';
      ctx.fillRect(48, 8, 7, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(50, 10, 3, 3);
    }
  });
}

function makeBannerStripTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 256, 20, (ctx) => {
    ctx.fillStyle = '#5f6978';
    ctx.fillRect(0, 0, 256, 20);
    const flags = [
      ['#006847', '#ffffff', '#ce1126'],
      ['#009b3a', '#f7d117', '#002776'],
      ['#74acdf', '#ffffff', '#74acdf'],
      ['#002395', '#ffffff', '#ed2939'],
      ['#c8102e', '#ffd100', '#111111'],
      ['#b22234', '#ffffff', '#3c3b6e'],
      ['#d52b1e', '#ffffff', '#d52b1e'],
      ['#009b3a', '#f7d117', '#009b3a']
    ];
    flags.forEach((f, i) => {
      const x = i * 32 + 5;
      ctx.fillStyle = f[0];
      ctx.fillRect(x, 3, 7, 14);
      ctx.fillStyle = f[1];
      ctx.fillRect(x + 7, 3, 8, 14);
      ctx.fillStyle = f[2];
      ctx.fillRect(x + 15, 3, 7, 14);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.strokeRect(x, 3, 22, 14);
    });
  });
}

function makeBlobShadowTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 32, 32, (ctx) => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.arc(16, 16, 13, 0, Math.PI * 2);
    ctx.fill();
  });
}

function makeRingTexture(device: pc.GraphicsDevice): pc.Texture {
  return makeCanvasTexture(device, 64, 64, (ctx) => {
    ctx.clearRect(0, 0, 64, 64);
    // Outer soft glow
    ctx.strokeStyle = 'rgba(255, 226, 89, 0.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp bright ring
    ctx.strokeStyle = '#fff394';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.stroke();
    // Forward direction arrow
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(32, 1);
    ctx.lineTo(40, 12);
    ctx.lineTo(24, 12);
    ctx.closePath();
    ctx.fill();
  });
}

export interface StadiumAssets {
  root: pc.Entity;
  blobShadowMat: pc.StandardMaterial;
  activeRingMat: pc.StandardMaterial;
  setAtmosphere: (timeOfDay: TimeOfDay, weather: WeatherType, dirLight: pc.Entity) => void;
  setStadiumStyle: (style: StadiumId) => void;
  updateAnimations: (dt: number, time: number, crowdExcitement: number) => void;
  spawnGoalConfetti: (x: number, z: number) => void;
}

export function buildStadiumAndPitch(app: pc.Application): StadiumAssets {
  const root = new pc.Entity('StadiumRoot');
  app.root.addChild(root);

  // Sky textures for DAY, DUSK, NIGHT
  const skyTextures: Record<TimeOfDay, pc.Texture> = {
    DAY: makeSkyTexture(app.graphicsDevice, 'DAY'),
    DUSK: makeSkyTexture(app.graphicsDevice, 'DUSK'),
    NIGHT: makeSkyTexture(app.graphicsDevice, 'NIGHT')
  };

  const skyMat = new pc.StandardMaterial();
  skyMat.diffuseMap = skyTextures.DUSK;
  skyMat.emissiveMap = skyTextures.DUSK;
  skyMat.emissive = new pc.Color(0.95, 0.95, 1.0);
  skyMat.useLighting = false;
  skyMat.update();

  const skyWall = new pc.Entity('SkyBackdrop');
  skyWall.addComponent('render', { type: 'plane', material: skyMat });
  skyWall.setLocalScale(150, 1, 64);
  skyWall.setLocalPosition(0, 20, -PITCH_HALF_D - 24);
  skyWall.setLocalEulerAngles(90, 0, 0);
  root.addChild(skyWall);

  // Animated Pixel Clouds drifting across the sky
  const cloudMat = makeFlatMaterial('#ffffff', '#dce8f5', 0.88);
  const clouds: { entity: pc.Entity; speed: number; baseY: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const cloud = new pc.Entity(`Cloud_${i}`);
    const puffA = new pc.Entity();
    puffA.addComponent('render', { type: 'box', material: cloudMat });
    puffA.setLocalScale(7.5 + (i % 3) * 2.2, 1.8, 1.2);
    cloud.addChild(puffA);

    const puffB = new pc.Entity();
    puffB.addComponent('render', { type: 'box', material: cloudMat });
    puffB.setLocalScale(4.6, 1.6, 1.2);
    puffB.setLocalPosition(-1.2, 1.2, 0);
    cloud.addChild(puffB);

    const baseY = 17 + (i % 3) * 4.2;
    cloud.setLocalPosition(-42 + i * 17, baseY, -PITCH_HALF_D - 21.5);
    root.addChild(cloud);
    clouds.push({ entity: cloud, speed: 1.1 + (i % 3) * 0.45, baseY });
  }

  // Outer running-track / stadium apron
  const apronMat = makeFlatMaterial('#235426');
  const apron = new pc.Entity('Apron');
  apron.addComponent('render', { type: 'plane', material: apronMat });
  apron.setLocalScale(76, 1, 56);
  apron.setLocalPosition(0, -0.02, 0);
  root.addChild(apron);

  // Main striped pitch
  const pitchMat = new pc.StandardMaterial();
  pitchMat.diffuseMap = makePitchTexture(app.graphicsDevice);
  pitchMat.shininess = 6;
  pitchMat.update();

  const pitch = new pc.Entity('Pitch');
  pitch.addComponent('render', { type: 'plane', material: pitchMat });
  pitch.setLocalScale(PITCH_HALF_W * 2 + 4.4, 1, PITCH_HALF_D * 2 + 4.0);
  pitch.setLocalPosition(0, 0, 0);
  root.addChild(pitch);

  // Goals with woven pixel-grid netting
  const postMat = makeFlatMaterial('#f8f9fa');
  const netMat = new pc.StandardMaterial();
  const netTex = makeGoalNetTexture(app.graphicsDevice);
  netMat.diffuseMap = netTex;
  netMat.opacityMap = netTex;
  netMat.diffuseMapTiling.set(4, 3);
  netMat.opacityMapTiling.set(4, 3);
  netMat.blendType = pc.BLEND_NORMAL;
  netMat.depthWrite = false;
  netMat.cull = pc.CULLFACE_NONE;
  netMat.update();

  for (const dir of [-1, 1]) {
    const goal = new pc.Entity(`Goal_${dir < 0 ? 'Left' : 'Right'}`);
    goal.setLocalPosition(dir * PITCH_HALF_W, 0, 0);
    root.addChild(goal);

    const makeBar = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, mat: pc.StandardMaterial) => {
      const e = new pc.Entity();
      e.addComponent('render', { type: 'box', material: mat });
      e.setLocalScale(sx, sy, sz);
      e.setLocalPosition(px, py, pz);
      goal.addChild(e);
    };

    // Posts & crossbar
    makeBar(0.24, GOAL_HEIGHT, 0.24, 0, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH, postMat);
    makeBar(0.24, GOAL_HEIGHT, 0.24, 0, GOAL_HEIGHT / 2, GOAL_HALF_WIDTH, postMat);
    makeBar(0.24, 0.24, GOAL_HALF_WIDTH * 2 + 0.24, 0, GOAL_HEIGHT, 0, postMat);

    // Rear support frame
    makeBar(0.14, GOAL_HEIGHT, 0.14, dir * GOAL_DEPTH, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH, postMat);
    makeBar(0.14, GOAL_HEIGHT, 0.14, dir * GOAL_DEPTH, GOAL_HEIGHT / 2, GOAL_HALF_WIDTH, postMat);
    makeBar(0.14, 0.14, GOAL_HALF_WIDTH * 2, dir * GOAL_DEPTH, GOAL_HEIGHT, 0, postMat);

    // Woven net panels
    makeBar(0.06, GOAL_HEIGHT, GOAL_HALF_WIDTH * 2, dir * GOAL_DEPTH, GOAL_HEIGHT / 2, 0, netMat);
    makeBar(GOAL_DEPTH, 0.06, GOAL_HALF_WIDTH * 2, dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0, netMat);
    makeBar(GOAL_DEPTH, GOAL_HEIGHT, 0.06, dir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH, netMat);
    makeBar(GOAL_DEPTH, GOAL_HEIGHT, 0.06, dir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, GOAL_HALF_WIDTH, netMat);
  }

  // 4 Animated Corner Flags
  const flagMat = makeFlatMaterial('#e63946', '#550000');
  const flagPennants: pc.Entity[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new pc.Entity('CornerFlag');
      pole.addComponent('render', { type: 'cylinder', material: postMat });
      pole.setLocalScale(0.1, 1.35, 0.1);
      pole.setLocalPosition(sx * PITCH_HALF_W, 0.67, sz * PITCH_HALF_D);
      root.addChild(pole);

      const pennant = new pc.Entity('Pennant');
      pennant.addComponent('render', { type: 'box', material: flagMat });
      pennant.setLocalScale(0.48, 0.3, 0.05);
      pennant.setLocalPosition(sx * PITCH_HALF_W - sx * 0.22, 1.18, sz * PITCH_HALF_D);
      root.addChild(pennant);
      flagPennants.push(pennant);
    }
  }

  // Perimeter Advertising Boards
  const adMat = new pc.StandardMaterial();
  adMat.diffuseMap = makeAdBoardTexture(app.graphicsDevice);
  adMat.emissive = new pc.Color(0.22, 0.22, 0.22);
  adMat.update();

  const northAds = new pc.Entity('NorthAdBoards');
  northAds.addComponent('render', { type: 'box', material: adMat });
  northAds.setLocalScale(52, 1.15, 0.4);
  northAds.setLocalPosition(0, 0.57, -PITCH_HALF_D - 2.6);
  root.addChild(northAds);

  // Crowd Stands (two-tier modular stands with animated crowd bounce)
  // Crowd textures for 4 distinct selectable stadiums (including Estadio Azteca!)
  const crowdTextures: Record<StadiumId, pc.Texture> = {
    AZTECA: makeCrowdTexture(
      app.graphicsDevice,
      ['#006847', '#008c5e', '#ffffff', '#ce1126', '#f7d117', '#006847', '#ce1126', '#ffffff'],
      '#3a423e'
    ),
    ARENA: makeCrowdTexture(
      app.graphicsDevice,
      ['#1d4ed8', '#38bdf8', '#ffffff', '#f8fafc', '#0284c7', '#ffcf33'],
      '#243045'
    ),
    CLASSIC: makeCrowdTexture(
      app.graphicsDevice,
      ['#f7d117', '#2563eb', '#e63946', '#ffffff', '#009b3a', '#ff9f1c'],
      '#4f555e'
    ),
    SUNSET: makeCrowdTexture(
      app.graphicsDevice,
      ['#8a1538', '#f59e0b', '#fef3c7', '#ffffff', '#c8102e', '#d97706'],
      '#594138'
    )
  };

  const crowdMat = new pc.StandardMaterial();
  crowdMat.diffuseMap = crowdTextures.AZTECA;
  crowdMat.shininess = 2;
  crowdMat.update();

  const bannerMat = new pc.StandardMaterial();
  bannerMat.diffuseMap = makeBannerStripTexture(app.graphicsDevice);
  bannerMat.emissive = new pc.Color(0.14, 0.14, 0.14);
  bannerMat.update();

  const roofMat = makeFlatMaterial('#3c4654');
  const crowdStands: { entity: pc.Entity; baseY: number }[] = [];

  const standConfigs = [
    { pos: [0, 3.0, -PITCH_HALF_D - 6.6], scale: [56, 5.4, 7.0] },
    { pos: [-PITCH_HALF_W - 6.6, 3.0, 0], scale: [7.0, 5.4, 34] },
    { pos: [PITCH_HALF_W + 6.6, 3.0, 0], scale: [7.0, 5.4, 34] }
  ];
  standConfigs.forEach((cfg, idx) => {
    const stand = new pc.Entity(`CrowdStand_${idx}`);
    stand.addComponent('render', { type: 'box', material: crowdMat });
    stand.setLocalPosition(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    stand.setLocalScale(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    root.addChild(stand);
    crowdStands.push({ entity: stand, baseY: cfg.pos[1] });
  });

  // Balcony national flag banner strip along north stand
  const flagStrip = new pc.Entity('NorthFlagBanner');
  flagStrip.addComponent('render', { type: 'box', material: bannerMat });
  flagStrip.setLocalScale(56, 1.15, 0.35);
  flagStrip.setLocalPosition(0, 6.2, -PITCH_HALF_D - 3.3);
  root.addChild(flagStrip);

  // Upper tier & stadium canopy roof (configured per stadium style)
  const upperNorth = new pc.Entity('UpperStandNorth');
  upperNorth.addComponent('render', { type: 'box', material: crowdMat });
  upperNorth.setLocalScale(58, 5.2, 6.5);
  upperNorth.setLocalPosition(0, 9.2, -PITCH_HALF_D - 9.2);
  root.addChild(upperNorth);
  crowdStands.push({ entity: upperNorth, baseY: 9.2 });

  const roofNorth = new pc.Entity('StadiumRoof');
  roofNorth.addComponent('render', { type: 'box', material: roofMat });
  roofNorth.setLocalScale(64, 0.95, 13.0);
  roofNorth.setLocalPosition(0, 12.1, -PITCH_HALF_D - 7.4);
  root.addChild(roofNorth);

  const setStadiumStyle = (style: StadiumId) => {
    crowdMat.diffuseMap = crowdTextures[style];
    crowdMat.update();

    if (style === 'AZTECA') {
      // Iconic steep 3-tier Estadio Azteca bowl with monumental overhanging cantilever roof
      upperNorth.enabled = true;
      upperNorth.setLocalScale(60, 5.6, 6.6);
      upperNorth.setLocalPosition(0, 9.4, -PITCH_HALF_D - 9.0);
      roofNorth.enabled = true;
      roofNorth.setLocalScale(66, 1.1, 14.2);
      roofNorth.setLocalPosition(0, 12.6, -PITCH_HALF_D - 7.2);
      roofMat.diffuse = colorFromHex('#3e4742');
      apronMat.diffuse = colorFromHex('#1c5928');
      bannerMat.emissive = new pc.Color(0.24, 0.2, 0.16);
    } else if (style === 'ARENA') {
      // Sleek modern blue/white World Arena
      upperNorth.enabled = true;
      upperNorth.setLocalScale(58, 4.6, 6.0);
      upperNorth.setLocalPosition(0, 8.9, -PITCH_HALF_D - 9.2);
      roofNorth.enabled = true;
      roofNorth.setLocalScale(62, 0.85, 11.5);
      roofNorth.setLocalPosition(0, 11.7, -PITCH_HALF_D - 7.6);
      roofMat.diffuse = colorFromHex('#cbd5e1');
      apronMat.diffuse = colorFromHex('#1e3a5f');
      bannerMat.emissive = new pc.Color(0.16, 0.28, 0.42);
    } else if (style === 'CLASSIC') {
      // Open-air retro park (wide view of sky & clouds!)
      upperNorth.enabled = false;
      roofNorth.enabled = false;
      apronMat.diffuse = colorFromHex('#2e6b30');
      bannerMat.emissive = new pc.Color(0.12, 0.12, 0.12);
    } else {
      // Warm sandstone/terracotta Sunset Bowl
      upperNorth.enabled = true;
      upperNorth.setLocalScale(58, 4.2, 6.2);
      upperNorth.setLocalPosition(0, 8.6, -PITCH_HALF_D - 9.2);
      roofNorth.enabled = true;
      roofNorth.setLocalScale(62, 0.9, 10.5);
      roofNorth.setLocalPosition(0, 11.2, -PITCH_HALF_D - 8.0);
      roofMat.diffuse = colorFromHex('#b45309');
      apronMat.diffuse = colorFromHex('#6b4423');
      bannerMat.emissive = new pc.Color(0.32, 0.22, 0.1);
    }
    roofMat.update();
    apronMat.update();
    bannerMat.update();
  };
  setStadiumStyle('AZTECA');

  // 4 Floodlight Towers with pixel bulb grid
  const towerMat = makeFlatMaterial('#5f6b7a');
  const bulbMat = new pc.StandardMaterial();
  bulbMat.diffuseMap = makeFloodlightTexture(app.graphicsDevice);
  bulbMat.emissiveMap = bulbMat.diffuseMap;
  bulbMat.emissive = new pc.Color(1, 0.96, 0.84);
  bulbMat.useLighting = false;
  bulbMat.update();

  const towerPositions: [number, number][] = [
    [-26, -21],
    [26, -21],
    [-26, 21],
    [26, 21]
  ];
  for (const [tx, tz] of towerPositions) {
    const tower = new pc.Entity('FloodlightTower');
    tower.addComponent('render', { type: 'box', material: towerMat });
    tower.setLocalScale(0.75, 13.8, 0.75);
    tower.setLocalPosition(tx, 6.9, tz);
    root.addChild(tower);

    const head = new pc.Entity('FloodlightHead');
    head.addComponent('render', { type: 'box', material: bulbMat });
    head.setLocalScale(3.6, 1.9, 0.7);
    head.setLocalPosition(tx, 14.1, tz);
    root.addChild(head);
  }

  // Team Benches on North Touchline
  const benchMat = makeFlatMaterial('#9ab0c7');
  for (const bx of [-8.5, 8.5]) {
    const bench = new pc.Entity('TeamBench');
    bench.addComponent('render', { type: 'box', material: benchMat });
    bench.setLocalScale(4.2, 1.35, 1.3);
    bench.setLocalPosition(bx, 0.67, -PITCH_HALF_D - 1.55);
    root.addChild(bench);
  }

  // Weather Particles (Rain / Snow pool)
  const rainMat = makeFlatMaterial('#b8dcff', '#8abfff', 0.72);
  const snowMat = makeFlatMaterial('#f4f9ff', '#dbeeff', 0.9);
  const weatherDrops: { entity: pc.Entity; speedY: number; speedX: number }[] = [];
  for (let i = 0; i < 65; i++) {
    const drop = new pc.Entity(`Weather_${i}`);
    drop.addComponent('render', { type: 'box', material: rainMat });
    drop.setLocalPosition((Math.random() - 0.5) * 58, Math.random() * 22, (Math.random() - 0.5) * 34);
    drop.enabled = false;
    root.addChild(drop);
    weatherDrops.push({
      entity: drop,
      speedY: 16 + Math.random() * 10,
      speedX: -3.5 - Math.random() * 2
    });
  }

  // Pixel-art Goal Confetti pool
  const confettiColors = ['#ffcf33', '#ff4747', '#45e045', '#57d8ff', '#ffffff', '#ff9f1c'];
  const confettiMats = confettiColors.map((hex) => makeFlatMaterial(hex, hex));
  const confetti: { entity: pc.Entity; vel: pc.Vec3; rot: pc.Vec3; life: number }[] = [];
  for (let i = 0; i < 42; i++) {
    const c = new pc.Entity(`Confetti_${i}`);
    c.addComponent('render', { type: 'box', material: confettiMats[i % confettiMats.length] });
    c.setLocalScale(0.28, 0.28, 0.08);
    c.enabled = false;
    root.addChild(c);
    confetti.push({ entity: c, vel: new pc.Vec3(), rot: new pc.Vec3(), life: 0 });
  }

  const spawnGoalConfetti = (x: number, z: number) => {
    for (const c of confetti) {
      c.entity.enabled = true;
      c.entity.setLocalPosition(x + (Math.random() - 0.5) * 2.5, 1.4 + Math.random() * 1.5, z + (Math.random() - 0.5) * 4.0);
      c.vel.set((Math.random() - 0.5) * 9, 5.5 + Math.random() * 7.5, (Math.random() - 0.5) * 9);
      c.rot.set(Math.random() * 320, Math.random() * 320, Math.random() * 320);
      c.life = 1.6 + Math.random() * 0.9;
    }
  };

  let currentWeather: WeatherType = 'CLEAR';

  const setAtmosphere = (timeOfDay: TimeOfDay, weather: WeatherType, dirLight: pc.Entity) => {
    currentWeather = weather;
    const skyTex = skyTextures[timeOfDay];
    skyMat.diffuseMap = skyTex;
    skyMat.emissiveMap = skyTex;

    const light = dirLight.light;
    if (timeOfDay === 'DAY') {
      app.scene.ambientLight = new pc.Color(0.68, 0.72, 0.78);
      if (light) {
        light.color = new pc.Color(1, 0.98, 0.9);
        light.intensity = weather === 'CLEAR' ? 1.35 : 0.95;
      }
      skyMat.emissive = weather === 'CLEAR' ? new pc.Color(1, 1, 1) : new pc.Color(0.7, 0.76, 0.85);
      bulbMat.emissive = new pc.Color(0.45, 0.45, 0.48);
      cloudMat.diffuse = colorFromHex(weather === 'CLEAR' ? '#ffffff' : '#9aa6b5');
    } else if (timeOfDay === 'DUSK') {
      app.scene.ambientLight = new pc.Color(0.56, 0.56, 0.68);
      if (light) {
        light.color = new pc.Color(1, 0.86, 0.72);
        light.intensity = weather === 'CLEAR' ? 1.15 : 0.85;
      }
      skyMat.emissive = weather === 'CLEAR' ? new pc.Color(0.95, 0.92, 0.98) : new pc.Color(0.65, 0.65, 0.76);
      bulbMat.emissive = new pc.Color(1, 0.95, 0.8);
      cloudMat.diffuse = colorFromHex(weather === 'CLEAR' ? '#ffd9c2' : '#7a7a8a');
    } else {
      app.scene.ambientLight = new pc.Color(0.42, 0.48, 0.62);
      if (light) {
        light.color = new pc.Color(0.84, 0.92, 1.0);
        light.intensity = weather === 'CLEAR' ? 0.95 : 0.75;
      }
      skyMat.emissive = new pc.Color(0.85, 0.88, 1.0);
      bulbMat.emissive = new pc.Color(1.25, 1.18, 0.95);
      cloudMat.diffuse = colorFromHex('#5c6c84');
    }
    skyMat.update();
    bulbMat.update();
    cloudMat.update();

    for (const d of weatherDrops) {
      d.entity.enabled = weather !== 'CLEAR';
      if (weather === 'RAIN') {
        if (d.entity.render) d.entity.render.material = rainMat;
        d.entity.setLocalScale(0.06, 0.95, 0.06);
        d.speedY = 22 + Math.random() * 10;
        d.speedX = -4.2;
      } else if (weather === 'SNOW') {
        if (d.entity.render) d.entity.render.material = snowMat;
        d.entity.setLocalScale(0.22, 0.22, 0.22);
        d.speedY = 3.2 + Math.random() * 2.2;
        d.speedX = -1.1 + Math.random() * 2.2;
      }
    }
  };

  const updateAnimations = (dt: number, time: number, crowdExcitement: number) => {
    // Drifting clouds
    for (const c of clouds) {
      const p = c.entity.getLocalPosition();
      let nx = p.x + c.speed * dt;
      if (nx > 58) nx = -58;
      c.entity.setLocalPosition(nx, c.baseY + Math.sin(time * 0.4 + c.speed) * 0.35, p.z);
    }

    // Corner flags waving in wind
    const windSpeed = currentWeather === 'RAIN' ? 8.5 : 4.2;
    flagPennants.forEach((f, i) => {
      f.setLocalEulerAngles(0, Math.sin(time * windSpeed + i) * 24, 0);
    });

    // Subtle crowd bounce (and excited wave on goals!)
    const amp = crowdExcitement > 0 ? 0.34 : 0.06;
    const freq = crowdExcitement > 0 ? 11.0 : 2.8;
    crowdStands.forEach((s, i) => {
      const p = s.entity.getLocalPosition();
      const bob = Math.abs(Math.sin(time * freq + i * 0.9)) * amp;
      s.entity.setLocalPosition(p.x, s.baseY + bob, p.z);
    });

    // Goal confetti particles
    for (const c of confetti) {
      if (!c.entity.enabled) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.entity.enabled = false;
        continue;
      }
      c.vel.y -= 11.5 * dt;
      c.vel.x *= Math.pow(0.55, dt);
      c.vel.z *= Math.pow(0.55, dt);
      const cp = c.entity.getLocalPosition();
      c.entity.setLocalPosition(cp.x + c.vel.x * dt, Math.max(0.1, cp.y + c.vel.y * dt), cp.z + c.vel.z * dt);
      c.entity.rotateLocal(c.rot.x * dt, c.rot.y * dt, c.rot.z * dt);
    }

    // Weather particles
    if (currentWeather !== 'CLEAR') {
      for (const d of weatherDrops) {
        const p = d.entity.getLocalPosition();
        let ny = p.y - d.speedY * dt;
        let nx = p.x + d.speedX * dt;
        if (ny < 0) {
          ny = 20 + Math.random() * 5;
          nx = (Math.random() - 0.5) * 58;
        }
        if (nx < -30) nx = 30;
        if (nx > 30) nx = -30;
        d.entity.setLocalPosition(nx, ny, p.z);
      }
    }
  };

  // Shared Blob Shadow & Active Player Ring Materials
  const blobShadowMat = new pc.StandardMaterial();
  blobShadowMat.diffuseMap = makeBlobShadowTexture(app.graphicsDevice);
  blobShadowMat.opacityMap = blobShadowMat.diffuseMap;
  blobShadowMat.blendType = pc.BLEND_NORMAL;
  blobShadowMat.depthWrite = false;
  blobShadowMat.useLighting = false;
  blobShadowMat.emissive = new pc.Color(1, 1, 1);
  blobShadowMat.update();

  const activeRingMat = new pc.StandardMaterial();
  activeRingMat.diffuseMap = makeRingTexture(app.graphicsDevice);
  activeRingMat.opacityMap = activeRingMat.diffuseMap;
  activeRingMat.blendType = pc.BLEND_NORMAL;
  activeRingMat.depthWrite = false;
  activeRingMat.useLighting = false;
  activeRingMat.emissive = new pc.Color(1, 1, 1);
  activeRingMat.update();

  return { root, blobShadowMat, activeRingMat, setAtmosphere, setStadiumStyle, updateAnimations, spawnGoalConfetti };
}
