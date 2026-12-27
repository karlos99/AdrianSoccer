import * as pc from 'playcanvas';
import type { AIState, AnimPose, TeamData } from '../types/game';
import { makeCanvasTexture, makeFlatMaterial, PITCH_HALF_D, PITCH_HALF_W } from './ProceduralModels';

function makeFaceMaterial(device: pc.GraphicsDevice, skinHex: string, hairHex: string): pc.StandardMaterial {
  const mat = new pc.StandardMaterial();
  mat.diffuseMap = makeCanvasTexture(device, 16, 16, (ctx) => {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 16, 16);
    // Hair fringe
    ctx.fillStyle = hairHex;
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillRect(0, 4, 2, 2);
    ctx.fillRect(14, 4, 2, 2);
    // Eyebrows
    ctx.fillStyle = hairHex;
    ctx.fillRect(3, 6, 3, 1);
    ctx.fillRect(10, 6, 3, 1);
    // Eyes
    ctx.fillStyle = '#141414';
    ctx.fillRect(4, 7, 2, 2);
    ctx.fillRect(10, 7, 2, 2);
    // Eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 7, 1, 1);
    ctx.fillRect(10, 7, 1, 1);
    // Subtle nose & mouth
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(7, 9, 2, 2);
    ctx.fillStyle = '#7a3e30';
    ctx.fillRect(6, 12, 4, 1);
  });
  mat.shininess = 4;
  mat.update();
  return mat;
}

function makeJerseyMaterial(
  device: pc.GraphicsDevice,
  primaryHex: string,
  secondaryHex: string,
  striped: boolean,
  jerseyNum: number,
  isBack: boolean
): pc.StandardMaterial {
  const mat = new pc.StandardMaterial();
  mat.diffuseMap = makeCanvasTexture(device, 24, 24, (ctx) => {
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 24, 24);
    if (striped) {
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(4, 0, 4, 24);
      ctx.fillRect(12, 0, 4, 24);
      ctx.fillRect(20, 0, 4, 24);
    } else {
      // Collar & hem trim
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(6, 0, 12, 3);
      ctx.fillRect(0, 21, 24, 3);
    }

    // Determine high-contrast number color
    const hexClean = primaryHex.replace('#', '');
    const r = parseInt(hexClean.slice(0, 2), 16);
    const g = parseInt(hexClean.slice(2, 4), 16);
    const b = parseInt(hexClean.slice(4, 6), 16);
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const numColor = lum > 0.62 ? '#11161f' : '#ffffff';

    if (isBack) {
      ctx.fillStyle = numColor;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(jerseyNum), 12, 13);
    } else {
      // Team crest on chest
      ctx.fillStyle = secondaryHex;
      ctx.fillRect(15, 5, 4, 4);
      ctx.fillStyle = numColor;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(jerseyNum), 8, 12);
    }
  });
  mat.shininess = 5;
  mat.update();
  return mat;
}

export interface PlayerConfig {
  team: TeamData;
  side: 'home' | 'away';
  index: number; // 0 = GK, 1..4 = outfield
  isGoalkeeper: boolean;
  homeAnchor: pc.Vec3;
  blobShadowMat: pc.StandardMaterial;
  activeRingMat: pc.StandardMaterial;
}

export class PlayerEntity {
  public readonly entity: pc.Entity;
  public readonly bodyPivot: pc.Entity;
  public readonly team: TeamData;
  public readonly side: 'home' | 'away';
  public readonly index: number;
  public readonly isGoalkeeper: boolean;
  public readonly surname: string;
  public readonly jerseyNumber: number;
  public readonly homeAnchor: pc.Vec3;

  // Articulated limbs
  private leftArm: pc.Entity;
  private rightArm: pc.Entity;
  private leftLeg: pc.Entity;
  private rightLeg: pc.Entity;
  private activeRing: pc.Entity;

  // Gameplay state
  public velocity = new pc.Vec3();
  public facing = new pc.Vec3(1, 0, 0);
  public aiState: AIState = 'SUPPORT_RUN';
  public animPose: AnimPose = 'IDLE';
  public animTime = 0;

  public stamina = 1.0;
  public stunTimer = 0;
  public kickAnimTimer = 0;
  public tackleTimer = 0;
  public tackleCooldown = 0;
  public diveTimer = 0;
  public gkHoldTimer = 0;
  public tackleDir = new pc.Vec3();
  public stealLockout = 0;
  public isControlled = false;
  public shotCharge = 0;

  public constructor(app: pc.Application, cfg: PlayerConfig) {
    this.team = cfg.team;
    this.side = cfg.side;
    this.index = cfg.index;
    this.isGoalkeeper = cfg.isGoalkeeper;
    this.surname = cfg.team.roster[cfg.index] ?? `PLAYER ${cfg.index + 1}`;
    this.jerseyNumber = cfg.isGoalkeeper ? 1 : [4, 8, 9, 10][cfg.index - 1] ?? cfg.index + 1;
    this.homeAnchor = cfg.homeAnchor.clone();
    this.facing.set(cfg.side === 'home' ? 1 : -1, 0, 0);

    this.entity = new pc.Entity(`Player_${cfg.side}_${cfg.index}`);
    app.root.addChild(this.entity);
    this.entity.setLocalPosition(cfg.homeAnchor.x, 0, cfg.homeAnchor.z);

    // Ground decals
    const shadow = new pc.Entity('Shadow');
    shadow.addComponent('render', { type: 'plane', material: cfg.blobShadowMat });
    shadow.setLocalScale(1.15, 1, 1.15);
    shadow.setLocalPosition(0, 0.02, 0);
    this.entity.addChild(shadow);

    this.activeRing = new pc.Entity('ActiveRing');
    this.activeRing.addComponent('render', { type: 'plane', material: cfg.activeRingMat });
    this.activeRing.setLocalScale(1.7, 1, 1.7);
    this.activeRing.setLocalPosition(0, 0.03, 0);
    this.activeRing.enabled = false;
    this.entity.addChild(this.activeRing);

    this.bodyPivot = new pc.Entity('BodyPivot');
    this.entity.addChild(this.bodyPivot);

    // Kit materials (goalkeeper wears distinct contrast kit)
    const jerseyHex = cfg.isGoalkeeper
      ? cfg.side === 'home'
        ? '#1ec8c8'
        : '#ff7b00'
      : cfg.team.kit.primary;
    const shortsHex = cfg.isGoalkeeper ? '#181c24' : cfg.team.kit.shorts;
    const socksHex = cfg.isGoalkeeper ? '#181c24' : cfg.team.kit.socks;

    const jerseyMat = makeFlatMaterial(jerseyHex);
    const shortsMat = makeFlatMaterial(shortsHex);
    const socksMat = makeFlatMaterial(socksHex);
    const skinMat = makeFlatMaterial(cfg.team.kit.skinTone);
    const hairMat = makeFlatMaterial(cfg.team.kit.hairColor);
    const bootMat = makeFlatMaterial('#161616');
    const gloveMat = makeFlatMaterial('#ffffff');

    // Torso
    const torso = new pc.Entity('Torso');
    torso.addComponent('render', { type: 'box', material: jerseyMat });
    torso.setLocalScale(0.58, 0.6, 0.34);
    torso.setLocalPosition(0, 0.96, 0);
    this.bodyPivot.addChild(torso);

    // Front & Back crisp pixel-art jersey plates with number & crest (matching ref_03)
    const frontMat = makeJerseyMaterial(
      app.graphicsDevice,
      jerseyHex,
      cfg.team.kit.secondary,
      Boolean(cfg.team.kit.striped && !cfg.isGoalkeeper),
      this.jerseyNumber,
      false
    );
    const backMat = makeJerseyMaterial(
      app.graphicsDevice,
      jerseyHex,
      cfg.team.kit.secondary,
      Boolean(cfg.team.kit.striped && !cfg.isGoalkeeper),
      this.jerseyNumber,
      true
    );

    const frontPlate = new pc.Entity('JerseyFront');
    frontPlate.addComponent('render', { type: 'plane', material: frontMat });
    frontPlate.setLocalScale(0.58, 1, 0.6);
    frontPlate.setLocalPosition(0, 0.96, 0.175);
    frontPlate.setLocalEulerAngles(90, 0, 0);
    this.bodyPivot.addChild(frontPlate);

    const backPlate = new pc.Entity('JerseyBack');
    backPlate.addComponent('render', { type: 'plane', material: backMat });
    backPlate.setLocalScale(0.58, 1, 0.6);
    backPlate.setLocalPosition(0, 0.96, -0.175);
    backPlate.setLocalEulerAngles(90, 180, 0);
    this.bodyPivot.addChild(backPlate);

    // Pelvis / Shorts
    const shorts = new pc.Entity('Shorts');
    shorts.addComponent('render', { type: 'box', material: shortsMat });
    shorts.setLocalScale(0.54, 0.27, 0.33);
    shorts.setLocalPosition(0, 0.58, 0);
    this.bodyPivot.addChild(shorts);

    // Head, Face & Hair
    const head = new pc.Entity('Head');
    head.addComponent('render', { type: 'box', material: skinMat });
    head.setLocalScale(0.46, 0.45, 0.42);
    head.setLocalPosition(0, 1.49, 0);
    this.bodyPivot.addChild(head);

    const facePlate = new pc.Entity('FacePlate');
    facePlate.addComponent('render', {
      type: 'plane',
      material: makeFaceMaterial(app.graphicsDevice, cfg.team.kit.skinTone, cfg.team.kit.hairColor)
    });
    facePlate.setLocalScale(0.46, 1, 0.45);
    facePlate.setLocalPosition(0, 1.49, 0.215);
    facePlate.setLocalEulerAngles(90, 0, 0);
    this.bodyPivot.addChild(facePlate);

    const hair = new pc.Entity('Hair');
    hair.addComponent('render', { type: 'box', material: hairMat });
    hair.setLocalScale(0.48, 0.16, 0.45);
    hair.setLocalPosition(0, 1.69, -0.02);
    this.bodyPivot.addChild(hair);

    // Arms
    const buildArm = (xOffset: number): pc.Entity => {
      const pivot = new pc.Entity('ArmPivot');
      pivot.setLocalPosition(xOffset, 1.18, 0);
      const sleeve = new pc.Entity('Sleeve');
      sleeve.addComponent('render', { type: 'box', material: jerseyMat });
      sleeve.setLocalScale(0.18, 0.22, 0.18);
      sleeve.setLocalPosition(0, -0.11, 0);
      pivot.addChild(sleeve);

      const forearm = new pc.Entity('Forearm');
      forearm.addComponent('render', { type: 'box', material: cfg.isGoalkeeper ? gloveMat : skinMat });
      forearm.setLocalScale(0.15, 0.28, 0.15);
      forearm.setLocalPosition(0, -0.34, 0);
      pivot.addChild(forearm);

      this.bodyPivot.addChild(pivot);
      return pivot;
    };

    this.leftArm = buildArm(-0.38);
    this.rightArm = buildArm(0.38);

    // Legs
    const buildLeg = (xOffset: number): pc.Entity => {
      const pivot = new pc.Entity('LegPivot');
      pivot.setLocalPosition(xOffset, 0.5, 0);

      const thigh = new pc.Entity('Thigh');
      thigh.addComponent('render', { type: 'box', material: skinMat });
      thigh.setLocalScale(0.19, 0.22, 0.19);
      thigh.setLocalPosition(0, -0.11, 0);
      pivot.addChild(thigh);

      const sock = new pc.Entity('Sock');
      sock.addComponent('render', { type: 'box', material: socksMat });
      sock.setLocalScale(0.18, 0.22, 0.18);
      sock.setLocalPosition(0, -0.31, 0);
      pivot.addChild(sock);

      const boot = new pc.Entity('Boot');
      boot.addComponent('render', { type: 'box', material: bootMat });
      boot.setLocalScale(0.2, 0.11, 0.28);
      boot.setLocalPosition(0, -0.45, 0.04);
      pivot.addChild(boot);

      this.bodyPivot.addChild(pivot);
      return pivot;
    };

    this.leftLeg = buildLeg(-0.15);
    this.rightLeg = buildLeg(0.15);
  }

  public getPosition(): pc.Vec3 {
    return this.entity.getLocalPosition();
  }

  public setPosition(x: number, z: number): void {
    this.entity.setLocalPosition(x, 0, z);
  }

  public resetToAnchor(): void {
    this.setPosition(this.homeAnchor.x, this.homeAnchor.z);
    this.velocity.set(0, 0, 0);
    this.stunTimer = 0;
    this.kickAnimTimer = 0;
    this.tackleTimer = 0;
    this.diveTimer = 0;
    this.gkHoldTimer = 0;
    this.shotCharge = 0;
    this.stamina = 1.0;
    this.facing.set(this.side === 'home' ? 1 : -1, 0, 0);
    this.aiState = this.isGoalkeeper ? 'GOALKEEPER' : 'SUPPORT_RUN';
  }

  public setControlled(active: boolean): void {
    this.isControlled = active;
    this.activeRing.enabled = active;
  }

  public getMoveSpeed(isSprinting: boolean): number {
    const statBonus = (this.team.stats.speed - 3) * 0.65;
    const base = 7.4 + statBonus;
    if (isSprinting && this.stamina > 0.08) {
      return base * 1.38;
    }
    return base;
  }

  public triggerKick(): void {
    this.kickAnimTimer = 0.24;
  }

  public triggerSlideTackle(dir: pc.Vec3): void {
    if (this.tackleCooldown > 0 || this.stunTimer > 0) return;
    this.tackleTimer = 0.34;
    this.tackleCooldown = 0.85;
    this.tackleDir.copy(dir).normalize();
    if (this.tackleDir.lengthSq() < 0.01) {
      this.tackleDir.copy(this.facing);
    }
    this.facing.copy(this.tackleDir);
  }

  public triggerGoalieDive(zDir: number): void {
    if (this.diveTimer > 0) return;
    this.diveTimer = 0.48;
    this.velocity.set(0, 0, Math.sign(zDir || 1) * 8.5);
  }

  public updateTimersAndPhysics(dt: number, celebrating: boolean): void {
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.kickAnimTimer > 0) this.kickAnimTimer = Math.max(0, this.kickAnimTimer - dt);
    if (this.tackleTimer > 0) this.tackleTimer = Math.max(0, this.tackleTimer - dt);
    if (this.tackleCooldown > 0) this.tackleCooldown = Math.max(0, this.tackleCooldown - dt);
    if (this.diveTimer > 0) this.diveTimer = Math.max(0, this.diveTimer - dt);
    if (this.gkHoldTimer > 0) this.gkHoldTimer = Math.max(0, this.gkHoldTimer - dt);
    if (this.stealLockout > 0) this.stealLockout = Math.max(0, this.stealLockout - dt);

    // Move entity
    const pos = this.entity.getLocalPosition();
    let nx = pos.x + this.velocity.x * dt;
    let nz = pos.z + this.velocity.z * dt;

    // Keep players inside stadium apron
    nx = Math.max(-PITCH_HALF_W - 1.2, Math.min(PITCH_HALF_W + 1.2, nx));
    nz = Math.max(-PITCH_HALF_D - 1.2, Math.min(PITCH_HALF_D + 1.2, nz));
    this.entity.setLocalPosition(nx, 0, nz);

    // Orientation from facing vector (+Z is local forward of rig)
    if (this.facing.lengthSq() > 0.001) {
      const yaw = (Math.atan2(this.facing.x, this.facing.z) * 180) / Math.PI;
      this.bodyPivot.setLocalEulerAngles(0, yaw, 0);
      this.activeRing.setLocalEulerAngles(0, yaw, 0);
    }

    // Choose animation pose
    if (celebrating) {
      this.animPose = 'CELEBRATE';
    } else if (this.diveTimer > 0) {
      this.animPose = 'GOALIE_DIVE';
    } else if (this.tackleTimer > 0 || this.stunTimer > 0) {
      this.animPose = 'SLIDE_TACKLE';
    } else if (this.kickAnimTimer > 0) {
      this.animPose = 'KICK';
    } else if (this.velocity.lengthSq() > 0.8) {
      this.animPose = 'SPRINT';
    } else {
      this.animPose = 'IDLE';
    }

    this.applyPoseAnimation(dt);
  }

  private applyPoseAnimation(dt: number): void {
    this.animTime += dt;
    // Reset local transform
    this.bodyPivot.setLocalPosition(0, 0, 0);
    const currentYaw = this.bodyPivot.getLocalEulerAngles().y;

    if (this.animPose === 'IDLE') {
      const bob = Math.sin(this.animTime * 4) * 0.02;
      this.bodyPivot.setLocalPosition(0, bob, 0);
      this.bodyPivot.setLocalEulerAngles(0, currentYaw, 0);
      this.leftArm.setLocalEulerAngles(0, 0, -8);
      this.rightArm.setLocalEulerAngles(0, 0, 8);
      this.leftLeg.setLocalEulerAngles(0, 0, 0);
      this.rightLeg.setLocalEulerAngles(0, 0, 0);
    } else if (this.animPose === 'SPRINT') {
      const spd = this.velocity.length();
      const swing = Math.sin(this.animTime * (8 + spd * 0.8)) * 42;
      const bob = Math.abs(Math.cos(this.animTime * (8 + spd * 0.8))) * 0.07;
      this.bodyPivot.setLocalPosition(0, bob, 0);
      this.bodyPivot.setLocalEulerAngles(10, currentYaw, 0);
      this.leftLeg.setLocalEulerAngles(swing, 0, 0);
      this.rightLeg.setLocalEulerAngles(-swing, 0, 0);
      this.leftArm.setLocalEulerAngles(-swing * 0.8, 0, -10);
      this.rightArm.setLocalEulerAngles(swing * 0.8, 0, 10);
    } else if (this.animPose === 'KICK') {
      this.bodyPivot.setLocalEulerAngles(-8, currentYaw, 0);
      this.rightLeg.setLocalEulerAngles(68, 0, 0);
      this.leftLeg.setLocalEulerAngles(-18, 0, 0);
      this.leftArm.setLocalEulerAngles(35, 0, -24);
      this.rightArm.setLocalEulerAngles(-35, 0, 24);
    } else if (this.animPose === 'SLIDE_TACKLE') {
      this.bodyPivot.setLocalPosition(0, 0.22, 0);
      this.bodyPivot.setLocalEulerAngles(-68, currentYaw, 0);
      this.rightLeg.setLocalEulerAngles(40, 0, 0);
      this.leftLeg.setLocalEulerAngles(-10, 0, 0);
      this.leftArm.setLocalEulerAngles(-30, 0, -35);
      this.rightArm.setLocalEulerAngles(25, 0, 35);
    } else if (this.animPose === 'GOALIE_DIVE') {
      this.bodyPivot.setLocalPosition(0, 0.55, 0);
      this.bodyPivot.setLocalEulerAngles(0, currentYaw, 72);
      this.leftArm.setLocalEulerAngles(150, 0, -15);
      this.rightArm.setLocalEulerAngles(150, 0, 15);
      this.leftLeg.setLocalEulerAngles(-15, 0, 0);
      this.rightLeg.setLocalEulerAngles(15, 0, 0);
    } else if (this.animPose === 'CELEBRATE') {
      const jump = Math.abs(Math.sin(this.animTime * 9)) * 0.36;
      this.bodyPivot.setLocalPosition(0, jump, 0);
      this.bodyPivot.setLocalEulerAngles(0, currentYaw, 0);
      this.leftArm.setLocalEulerAngles(155, 0, -25);
      this.rightArm.setLocalEulerAngles(155, 0, 25);
      this.leftLeg.setLocalEulerAngles(10, 0, -8);
      this.rightLeg.setLocalEulerAngles(-10, 0, 8);
    }
  }
}
