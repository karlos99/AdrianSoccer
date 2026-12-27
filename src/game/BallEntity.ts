import * as pc from 'playcanvas';
import {
  GOAL_DEPTH,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  makeFlatMaterial,
  makeSoccerBallTexture,
  PITCH_HALF_D,
  PITCH_HALF_W
} from './ProceduralModels';
import type { PlayerEntity } from './PlayerEntity';

interface DustParticle {
  entity: pc.Entity;
  vel: pc.Vec3;
  life: number;
  maxLife: number;
}

export class BallEntity {
  public readonly entity: pc.Entity;
  public readonly mesh: pc.Entity;
  public readonly shadow: pc.Entity;
  public position = new pc.Vec3(0, 0.34, 0);
  public velocity = new pc.Vec3(0, 0, 0);
  public spinCurve = 0; // lateral curve acceleration
  public owner: PlayerEntity | null = null;
  public lastTouchSide: 'home' | 'away' | null = null;
  public aftertouchTimer = 0;

  private readonly radius = 0.34;
  private particles: DustParticle[] = [];
  private particleIdx = 0;
  private trailEntities: pc.Entity[] = [];
  private trailPositions: pc.Vec3[] = [];

  public constructor(app: pc.Application, blobShadowMat: pc.StandardMaterial) {
    this.entity = new pc.Entity('SoccerBall');
    app.root.addChild(this.entity);

    // Classic pixel-art soccer ball texture
    const ballMat = new pc.StandardMaterial();
    ballMat.diffuseMap = makeSoccerBallTexture(app.graphicsDevice);
    ballMat.shininess = 18;
    ballMat.update();

    this.mesh = new pc.Entity('BallMesh');
    this.mesh.addComponent('render', { type: 'sphere', material: ballMat });
    this.mesh.setLocalScale(this.radius * 2, this.radius * 2, this.radius * 2);
    this.entity.addChild(this.mesh);

    // Speed trail streaks for charged shots (matching ref_02)
    const trailMat = makeFlatMaterial('#ffffff', '#fff6b8', 0.55);
    for (let i = 0; i < 4; i++) {
      const te = new pc.Entity(`BallTrail_${i}`);
      te.addComponent('render', { type: 'sphere', material: trailMat });
      const s = 0.38 - i * 0.07;
      te.setLocalScale(s, s, s);
      te.enabled = false;
      app.root.addChild(te);
      this.trailEntities.push(te);
      this.trailPositions.push(new pc.Vec3());
    }

    this.shadow = new pc.Entity('BallShadow');
    this.shadow.addComponent('render', { type: 'plane', material: blobShadowMat });
    this.shadow.setLocalScale(0.88, 1, 0.88);
    app.root.addChild(this.shadow);

    // Pre-allocate 32 dust puff particles for sprints, slides, and shots
    const dustMat = makeFlatMaterial('#e6dfd0', '#6b6659', 0.85);
    for (let i = 0; i < 32; i++) {
      const e = new pc.Entity(`Dust_${i}`);
      e.addComponent('render', { type: 'box', material: dustMat });
      e.enabled = false;
      app.root.addChild(e);
      this.particles.push({ entity: e, vel: new pc.Vec3(), life: 0, maxLife: 0.35 });
    }
  }

  public resetCenter(): void {
    this.owner = null;
    this.position.set(0, this.radius, 0);
    this.velocity.set(0, 0, 0);
    this.spinCurve = 0;
    this.syncTransforms();
  }

  public spawnDust(x: number, y: number, z: number, count = 4, speed = 2.4): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIdx];
      this.particleIdx = (this.particleIdx + 1) % this.particles.length;
      p.life = 0.28 + Math.random() * 0.16;
      p.maxLife = p.life;
      p.entity.enabled = true;
      p.entity.setLocalPosition(
        x + (Math.random() - 0.5) * 0.4,
        y + 0.15,
        z + (Math.random() - 0.5) * 0.4
      );
      p.entity.setLocalScale(0.26, 0.26, 0.26);
      p.vel.set(
        (Math.random() - 0.5) * speed,
        0.7 + Math.random() * 1.1,
        (Math.random() - 0.5) * speed
      );
    }
  }

  public applyAftertouch(dirX: number, dirZ: number, dt: number): void {
    if (this.owner || this.aftertouchTimer <= 0) return;
    this.aftertouchTimer = Math.max(0, this.aftertouchTimer - dt);
    if (Math.hypot(dirX, dirZ) > 0.1) {
      // Sensible Soccer mid-flight curve control!
      this.velocity.z += dirZ * 10.5 * dt;
      this.velocity.x += dirX * 4.5 * dt;
    }
  }

  public kick(dir: pc.Vec3, speed: number, lift: number, curve = 0, allowAftertouch = false): void {
    this.owner = null;
    const norm = dir.clone().normalize();
    this.velocity.set(norm.x * speed, lift, norm.z * speed);
    this.spinCurve = curve;
    this.aftertouchTimer = allowAftertouch ? 0.45 : 0;
    this.spawnDust(this.position.x, 0.1, this.position.z, 5, 3.2);
  }

  public update(
    dt: number,
    onGoal: (scoringSide: 'home' | 'away') => void,
    onPostClang: () => void,
    wetTurf = false,
    allowGoalScoring = true
  ): void {
    // Update dust particles
    for (const p of this.particles) {
      if (!p.entity.enabled) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.entity.enabled = false;
        continue;
      }
      const pos = p.entity.getLocalPosition();
      p.entity.setLocalPosition(pos.x + p.vel.x * dt, pos.y + p.vel.y * dt, pos.z + p.vel.z * dt);
      const s = 0.28 * (p.life / p.maxLife);
      p.entity.setLocalScale(s, s, s);
    }

    if (this.owner) {
      const ownerPos = this.owner.getPosition();
      if (this.owner.isGoalkeeper && this.owner.gkHoldTimer > 0) {
        // Goalie holds ball up securely in gloves before clearing
        this.position.set(
          ownerPos.x + this.owner.facing.x * 0.52,
          1.12,
          ownerPos.z + this.owner.facing.z * 0.52
        );
        this.velocity.set(0, 0, 0);
        this.spinCurve = 0;
        this.lastTouchSide = this.owner.side;
        this.syncTransforms();
        return;
      }

      // Magnetic dribble: anchor slightly ahead of owner's feet along facing vector
      const targetX = ownerPos.x + this.owner.facing.x * 0.72;
      const targetZ = ownerPos.z + this.owner.facing.z * 0.72;
      this.position.x += (targetX - this.position.x) * Math.min(1, dt * 20);
      this.position.z += (targetZ - this.position.z) * Math.min(1, dt * 20);
      this.position.y = this.radius;
      this.velocity.copy(this.owner.velocity);
      this.spinCurve = 0;
      this.lastTouchSide = this.owner.side;
      this.mesh.rotateLocal(this.velocity.z * dt * 95, 0, -this.velocity.x * dt * 95);
      this.syncTransforms();
      return;
    }

    // Apply lateral curve
    if (Math.abs(this.spinCurve) > 0.01) {
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 1) {
        const perpX = -this.velocity.z / horizSpeed;
        const perpZ = this.velocity.x / horizSpeed;
        this.velocity.x += perpX * this.spinCurve * dt;
        this.velocity.z += perpZ * this.spinCurve * dt;
      }
      this.spinCurve *= Math.pow(0.45, dt);
    }

    const prevX = this.position.x;

    // Gravity & ground friction (rain makes turf faster!)
    this.velocity.y -= 23 * dt;
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    if (this.position.y <= this.radius) {
      this.position.y = this.radius;
      if (this.velocity.y < -1.8) {
        this.velocity.y = -this.velocity.y * 0.5;
      } else {
        this.velocity.y = 0;
      }
      const dragBase = wetTurf ? 0.48 : 0.34;
      const drag = Math.pow(dragBase, dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;
    } else {
      const airDrag = Math.pow(0.9, dt);
      this.velocity.x *= airDrag;
      this.velocity.z *= airDrag;
    }

    // Check goal window with generous arcade tolerances (no tunneling!)
    const inGoalZ = Math.abs(this.position.z) < GOAL_HALF_WIDTH - 0.12;
    const underCrossbar = this.position.y < GOAL_HEIGHT + 0.15;

    if (allowGoalScoring && inGoalZ && underCrossbar) {
      if (this.position.x >= PITCH_HALF_W - 0.08 || (prevX < PITCH_HALF_W && this.position.x >= PITCH_HALF_W)) {
        onGoal('home');
        this.syncTransforms();
        return;
      }
      if (this.position.x <= -PITCH_HALF_W + 0.08 || (prevX > -PITCH_HALF_W && this.position.x <= -PITCH_HALF_W)) {
        onGoal('away');
        this.syncTransforms();
        return;
      }
    }

    // If inside net during goal celebration, contain inside net back/sides
    if (!allowGoalScoring && inGoalZ) {
      const netLimitX = PITCH_HALF_W + GOAL_DEPTH - this.radius;
      if (this.position.x > netLimitX) {
        this.position.x = netLimitX;
        this.velocity.x = -Math.abs(this.velocity.x) * 0.2;
      } else if (this.position.x < -netLimitX) {
        this.position.x = -netLimitX;
        this.velocity.x = Math.abs(this.velocity.x) * 0.2;
      }
      this.velocity.x *= Math.pow(0.18, dt);
      this.velocity.z *= Math.pow(0.18, dt);
      this.mesh.rotateLocal(this.velocity.z * dt * 80, 0, -this.velocity.x * dt * 80);
      this.syncTransforms();
      return;
    }

    // Post clang check (only on outer edges of posts)
    for (const gx of [-PITCH_HALF_W, PITCH_HALF_W]) {
      for (const gz of [-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH]) {
        const dx = this.position.x - gx;
        const dz = this.position.z - gz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.34 && this.position.y < GOAL_HEIGHT) {
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          this.position.x = gx + nx * 0.38;
          this.position.z = gz + nz * 0.38;
          const dot = this.velocity.x * nx + this.velocity.z * nz;
          if (dot < 0) {
            this.velocity.x -= 1.65 * dot * nx;
            this.velocity.z -= 1.65 * dot * nz;
            onPostClang();
          }
        }
      }
    }

    // Arcade wall / boundary rebounds (except inside goal mouth!)
    if (this.position.z > PITCH_HALF_D - this.radius) {
      this.position.z = PITCH_HALF_D - this.radius;
      this.velocity.z = -Math.abs(this.velocity.z) * 0.72;
    } else if (this.position.z < -PITCH_HALF_D + this.radius) {
      this.position.z = -PITCH_HALF_D + this.radius;
      this.velocity.z = Math.abs(this.velocity.z) * 0.72;
    }

    if (!(inGoalZ && underCrossbar)) {
      if (this.position.x > PITCH_HALF_W - this.radius) {
        this.position.x = PITCH_HALF_W - this.radius;
        this.velocity.x = -Math.abs(this.velocity.x) * 0.72;
      } else if (this.position.x < -PITCH_HALF_W + this.radius) {
        this.position.x = -PITCH_HALF_W + this.radius;
        this.velocity.x = Math.abs(this.velocity.x) * 0.72;
      }
    }

    this.mesh.rotateLocal(this.velocity.z * dt * 110, 0, -this.velocity.x * dt * 110);
    this.syncTransforms();
  }

  private syncTransforms(): void {
    this.entity.setLocalPosition(this.position.x, this.position.y, this.position.z);
    const shadowScale = Math.max(0.45, 0.88 - (this.position.y - this.radius) * 0.12);
    this.shadow.setLocalPosition(this.position.x, 0.025, this.position.z);
    this.shadow.setLocalScale(shadowScale, 1, shadowScale);

    // Update speed trail for fast shots/passes
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const showTrail = !this.owner && speed > 14;
    for (let i = this.trailPositions.length - 1; i > 0; i--) {
      this.trailPositions[i].copy(this.trailPositions[i - 1]);
    }
    this.trailPositions[0].copy(this.position);

    this.trailEntities.forEach((te, i) => {
      te.enabled = showTrail;
      if (showTrail) {
        te.setLocalPosition(
          this.trailPositions[i].x,
          this.trailPositions[i].y,
          this.trailPositions[i].z
        );
      }
    });
  }
}
