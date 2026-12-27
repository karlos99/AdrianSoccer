import * as pc from 'playcanvas';
import type { SoundEngine } from '../audio/SoundEngine';
import type {
  CameraView,
  MatchConfig,
  MatchHudState,
  MatchPhase,
  RadarDot,
  StadiumId,
  TimeOfDay,
  WeatherType
} from '../types/game';
import { BallEntity } from './BallEntity';
import { PlayerEntity } from './PlayerEntity';
import {
  buildStadiumAndPitch,
  PITCH_HALF_D,
  PITCH_HALF_W,
  type StadiumAssets
} from './ProceduralModels';

export interface InputState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  passJustPressed: boolean;
  shootHeld: boolean;
  shootJustPressed: boolean;
  shootJustReleased: boolean;
}

export class MatchManager {
  private app: pc.Application;
  private cameraEntity: pc.Entity;
  private dirLight: pc.Entity;
  private stadium: StadiumAssets;
  private ball: BallEntity;
  private homePlayers: PlayerEntity[] = [];
  private awayPlayers: PlayerEntity[] = [];
  private activePlayer: PlayerEntity | null = null;
  private config: MatchConfig | null = null;

  // Atmosphere & Camera View
  private timeOfDay: TimeOfDay = 'DUSK';
  private weather: WeatherType = 'CLEAR';
  private cameraView: CameraView = 'BROADCAST';
  private worldTime = 0;
  private autoSwitchCooldown = 0;
  private aftertouchTimer = 0;

  // Match flow state
  private phase: MatchPhase = 'PRE_KICKOFF';
  private half: 1 | 2 = 1;
  private elapsedHalfSeconds = 0;
  private phaseTimer = 0;
  private homeScore = 0;
  private awayScore = 0;
  private goalBannerText: string | null = null;
  public paused = false;

  // Juice
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private camFocus = new pc.Vec3(0, 0, 0);

  // Input tracking
  private keys = new Set<string>();
  private prevPassDown = false;
  private prevShootDown = false;
  private touchMove = { x: 0, z: 0 };
  private touchSprint = false;
  private touchPass = false;
  private touchShoot = false;

  private sound: SoundEngine;
  private onHudUpdate: (state: MatchHudState) => void;
  private onMatchEnd: (homeScore: number, awayScore: number) => void;

  public constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    onHudUpdate: (state: MatchHudState) => void,
    onMatchEnd: (homeScore: number, awayScore: number) => void
  ) {
    this.sound = sound;
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;

    this.app = new pc.Application(canvas, {
      graphicsDeviceOptions: {
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance'
      }
    });
    this.app.setCanvasFillMode(pc.FILLMODE_NONE);
    this.app.setCanvasResolution(pc.RESOLUTION_FIXED, 640, 360);
    this.app.scene.ambientLight = new pc.Color(0.58, 0.62, 0.68);

    // Camera (angled broadcast view matching ref_02)
    this.cameraEntity = new pc.Entity('BroadcastCamera');
    this.cameraEntity.addComponent('camera', {
      clearColor: new pc.Color(0.08, 0.14, 0.25),
      fov: 42,
      nearClip: 0.5,
      farClip: 180
    });
    this.cameraEntity.setLocalPosition(0, 15.8, 23.0);
    this.cameraEntity.lookAt(0, 0.5, 0);
    this.app.root.addChild(this.cameraEntity);

    // Single Directional Light (no real-time shadow cascades)
    this.dirLight = new pc.Entity('SunLight');
    this.dirLight.addComponent('light', {
      type: 'directional',
      color: new pc.Color(1, 0.96, 0.88),
      intensity: 1.15,
      castShadows: false
    });
    this.dirLight.setLocalEulerAngles(52, 28, 0);
    this.app.root.addChild(this.dirLight);

    this.stadium = buildStadiumAndPitch(this.app);
    this.stadium.setAtmosphere(this.timeOfDay, this.weather, this.dirLight);
    this.ball = new BallEntity(this.app, this.stadium.blobShadowMat);

    this.bindKeyboard();
    this.app.on('update', (dt: number) => this.update(Math.min(dt, 0.05)));
    this.app.start();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  public setTouchControls(moveX: number, moveZ: number, passDown: boolean, shootDown: boolean, sprintDown: boolean): void {
    this.touchMove.x = moveX;
    this.touchMove.z = moveZ;
    this.touchPass = passDown;
    this.touchShoot = shootDown;
    this.touchSprint = sprintDown;
  }

  public showMenuBackdrop(): void {
    this.sound.setCrowdActive(false);
    this.clearPlayers();
    this.config = null;
    this.ball.resetCenter();
    this.camFocus.set(0, 0, 0);
    this.cameraEntity.setLocalPosition(0, 13.5, 26);
    this.cameraEntity.lookAt(0, 1.5, -5);
  }

  public setAtmosphere(timeOfDay: TimeOfDay, weather: WeatherType): void {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.stadium.setAtmosphere(timeOfDay, weather, this.dirLight);
  }

  public setStadiumStyle(style: StadiumId): void {
    this.stadium.setStadiumStyle(style);
  }

  public getCameraView(): CameraView {
    return this.cameraView;
  }

  public cycleCameraView(): CameraView {
    const order: CameraView[] = ['BROADCAST', 'CLOSE', 'HIGH', 'ENDLINE'];
    this.cameraView = order[(order.indexOf(this.cameraView) + 1) % order.length];
    return this.cameraView;
  }

  public startMatch(config: MatchConfig): void {
    this.config = config;
    this.setAtmosphere(config.timeOfDay, config.weather);
    this.setStadiumStyle(config.stadium);
    this.paused = false;
    this.homeScore = 0;
    this.awayScore = 0;
    this.half = 1;
    this.elapsedHalfSeconds = 0;
    this.goalBannerText = null;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.autoSwitchCooldown = 0;

    this.clearPlayers();
    this.spawnTeams(config);
    this.resetForKickoff('home');
    this.phase = 'PRE_KICKOFF';
    this.phaseTimer = 1.25;
    this.sound.setCrowdActive(true);
    this.sound.playWhistle(false);
  }

  private clearPlayers(): void {
    for (const p of [...this.homePlayers, ...this.awayPlayers]) {
      p.entity.destroy();
    }
    this.homePlayers = [];
    this.awayPlayers = [];
    this.activePlayer = null;
  }

  private spawnTeams(config: MatchConfig): void {
    const homeAnchors: [number, number][] = [
      [-PITCH_HALF_W + 1.4, 0],     // GK
      [-13, -5.5],                  // Def L
      [-13, 5.5],                   // Def R
      [-5.5, -4.5],                 // Mid/Fwd L
      [-2.5, 1.5]                   // Striker
    ];
    const awayAnchors: [number, number][] = [
      [PITCH_HALF_W - 1.4, 0],      // GK
      [13, -5.5],
      [13, 5.5],
      [5.5, 4.5],
      [3.5, -1.5]
    ];

    for (let i = 0; i < 5; i++) {
      const hp = new PlayerEntity(this.app, {
        team: config.homeTeam,
        side: 'home',
        index: i,
        isGoalkeeper: i === 0,
        homeAnchor: new pc.Vec3(homeAnchors[i][0], 0, homeAnchors[i][1]),
        blobShadowMat: this.stadium.blobShadowMat,
        activeRingMat: this.stadium.activeRingMat
      });
      this.homePlayers.push(hp);

      const ap = new PlayerEntity(this.app, {
        team: config.awayTeam,
        side: 'away',
        index: i,
        isGoalkeeper: i === 0,
        homeAnchor: new pc.Vec3(awayAnchors[i][0], 0, awayAnchors[i][1]),
        blobShadowMat: this.stadium.blobShadowMat,
        activeRingMat: this.stadium.activeRingMat
      });
      this.awayPlayers.push(ap);
    }

    this.setActivePlayer(this.homePlayers[4]);
  }

  private setActivePlayer(player: PlayerEntity): void {
    if (this.activePlayer) {
      this.activePlayer.setControlled(false);
      this.activePlayer.shotCharge = 0;
    }
    this.activePlayer = player;
    this.activePlayer.setControlled(true);
  }

  private resetForKickoff(kickoffSide: 'home' | 'away'): void {
    this.ball.resetCenter();
    for (const p of [...this.homePlayers, ...this.awayPlayers]) {
      p.resetToAnchor();
    }
    if (kickoffSide === 'home') {
      this.homePlayers[4].setPosition(-1.2, 0);
      this.setActivePlayer(this.homePlayers[4]);
    } else {
      this.awayPlayers[4].setPosition(1.2, 0);
      this.setActivePlayer(this.homePlayers[4]);
    }
  }

  private readInput(): InputState {
    let mx = this.touchMove.x;
    let mz = this.touchMove.z;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    let passDown = this.keys.has('KeyJ') || this.keys.has('KeyZ') || this.touchPass;
    let shootDown =
      this.keys.has('KeyK') || this.keys.has('KeyX') || this.keys.has('Space') || this.touchShoot;
    let sprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyL') ||
      this.keys.has('KeyC') ||
      this.touchSprint;

    // Web Gamepad API support (Super Sidekicks / modern diamond layout)
    const gamepads = navigator.getGamepads?.();
    const gp = gamepads ? Array.from(gamepads).find((g) => g && g.connected) : null;
    if (gp) {
      const deadzone = 0.22;
      const ax0 = Math.abs(gp.axes[0] ?? 0) > deadzone ? (gp.axes[0] ?? 0) : 0;
      const ax1 = Math.abs(gp.axes[1] ?? 0) > deadzone ? (gp.axes[1] ?? 0) : 0;
      let gx = ax0;
      let gz = ax1;
      if (gp.buttons[14]?.pressed) gx -= 1; // D-pad Left
      if (gp.buttons[15]?.pressed) gx += 1; // D-pad Right
      if (gp.buttons[12]?.pressed) gz -= 1; // D-pad Up
      if (gp.buttons[13]?.pressed) gz += 1; // D-pad Down
      if (Math.hypot(gx, gz) > 0.1) {
        const gLen = Math.hypot(gx, gz);
        mx = gx / Math.max(1, gLen);
        mz = gz / Math.max(1, gLen);
      }
      if (gp.buttons[0]?.pressed) passDown = true; // A / Cross = Pass / Switch
      if (gp.buttons[2]?.pressed) shootDown = true; // X / Square = Shoot / Tackle
      if (gp.buttons[1]?.pressed || gp.buttons[5]?.pressed || gp.buttons[7]?.pressed) {
        sprint = true; // B / RB / RT = Dash
      }
    }

    const passJustPressed = passDown && !this.prevPassDown;
    const shootJustPressed = shootDown && !this.prevShootDown;
    const shootJustReleased = !shootDown && this.prevShootDown;

    this.prevPassDown = passDown;
    this.prevShootDown = shootDown;

    return {
      moveX: mx,
      moveZ: mz,
      sprint,
      passJustPressed,
      shootHeld: shootDown,
      shootJustPressed,
      shootJustReleased
    };
  }

  private update(dt: number): void {
    this.worldTime += dt;
    const crowdExcitement = this.phase === 'GOAL_CELEBRATION' ? 1 : 0;
    this.stadium.updateAnimations(dt, this.worldTime, crowdExcitement);

    if (!this.config) {
      // Gentle idle camera orbit on Team Select
      const t = performance.now() * 0.0002;
      this.cameraEntity.setLocalPosition(Math.sin(t) * 6, 12.5, 25);
      this.cameraEntity.lookAt(0, 1.8, -6);
      return;
    }

    if (this.paused) return;
    if (this.autoSwitchCooldown > 0) this.autoSwitchCooldown = Math.max(0, this.autoSwitchCooldown - dt);
    if (this.aftertouchTimer > 0) this.aftertouchTimer = Math.max(0, this.aftertouchTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    // Match phase state machine
    if (this.phase === 'PRE_KICKOFF') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = this.half === 1 ? 'FIRST_HALF' : 'SECOND_HALF';
        this.sound.playWhistle(false);
      }
      this.updatePlayersVisualOnly(dt, false);
      this.updateCamera(dt);
      this.emitHudState();
      return;
    }

    if (this.phase === 'GOAL_CELEBRATION') {
      this.phaseTimer -= dt;
      this.ball.update(dt, () => {}, () => {}, this.weather === 'RAIN', false);
      this.updatePlayersVisualOnly(dt, true);
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        this.goalBannerText = null;
        this.resetForKickoff(this.ball.lastTouchSide === 'home' ? 'away' : 'home');
        this.phase = 'PRE_KICKOFF';
        this.phaseTimer = 0.9;
      }
      this.emitHudState();
      return;
    }

    if (this.phase === 'HALFTIME') {
      this.phaseTimer -= dt;
      this.updatePlayersVisualOnly(dt, false);
      if (this.phaseTimer <= 0) {
        this.half = 2;
        this.elapsedHalfSeconds = 0;
        this.goalBannerText = null;
        this.resetForKickoff('away');
        this.phase = 'PRE_KICKOFF';
        this.phaseTimer = 1.0;
        this.sound.playWhistle(false);
      }
      this.emitHudState();
      return;
    }

    if (this.phase === 'FULLTIME') {
      this.updatePlayersVisualOnly(dt, false);
      this.emitHudState();
      return;
    }

    // Active gameplay (FIRST_HALF or SECOND_HALF)
    const halfDuration = this.config.halfMinutes * 60;
    this.elapsedHalfSeconds += dt;
    if (this.elapsedHalfSeconds >= halfDuration) {
      if (this.half === 1) {
        this.phase = 'HALFTIME';
        this.phaseTimer = 2.0;
        this.goalBannerText = 'HALF TIME';
        this.sound.playWhistle(true);
      } else {
        this.phase = 'FULLTIME';
        this.sound.playWhistle(true);
        this.onMatchEnd(this.homeScore, this.awayScore);
      }
      this.emitHudState();
      return;
    }

    const input = this.readInput();
    this.handleAutoSwitchOnDefense();
    this.handlePlayerControls(dt, input);
    this.updateTeamAI(dt);
    this.handleBallOwnershipAndTackles();

    this.ball.update(
      dt,
      (scoringSide) => this.handleGoal(scoringSide),
      () => {
        this.sound.playPostClang();
        this.triggerCameraShake(0.22, 0.45);
      },
      this.weather === 'RAIN',
      true
    );

    for (const p of [...this.homePlayers, ...this.awayPlayers]) {
      p.updateTimersAndPhysics(dt, false);
    }

    this.updateCamera(dt);
    this.emitHudState();
  }

  private updatePlayersVisualOnly(dt: number, celebrating: boolean): void {
    for (const p of [...this.homePlayers, ...this.awayPlayers]) {
      p.velocity.set(0, 0, 0);
      p.updateTimersAndPhysics(dt, celebrating);
    }
  }

  private handlePlayerControls(dt: number, input: InputState): void {
    const p = this.activePlayer;
    if (!p) return;

    if (p.stunTimer > 0) {
      p.velocity.scale(0.88);
      p.shotCharge = 0;
      return;
    }

    if (p.tackleTimer > 0) {
      p.velocity.copy(p.tackleDir).scale(13.8);
      if (Math.random() < 0.45) {
        const pos = p.getPosition();
        this.ball.spawnDust(pos.x, 0, pos.z, 1, 1.5);
      }
      return;
    }

    // Stamina regen / drain
    const staminaBonus = 0.75 + p.team.stats.stamina * 0.12;
    if (input.sprint && (input.moveX !== 0 || input.moveZ !== 0)) {
      p.stamina = Math.max(0, p.stamina - (0.34 / staminaBonus) * dt);
      if (Math.random() < 0.25) {
        const pos = p.getPosition();
        this.ball.spawnDust(pos.x, 0, pos.z, 1, 1.2);
      }
    } else {
      p.stamina = Math.min(1, p.stamina + 0.25 * staminaBonus * dt);
    }

    const speed = p.getMoveSpeed(input.sprint);
    p.velocity.set(input.moveX * speed, 0, input.moveZ * speed);
    if (Math.hypot(input.moveX, input.moveZ) > 0.1) {
      p.facing.set(input.moveX, 0, input.moveZ).normalize();
    }

    const hasBall = this.ball.owner === p;

    if (hasBall) {
      // Pass on tap
      if (input.passJustPressed) {
        this.performPass(p);
        p.shotCharge = 0;
        return;
      }

      // Charge shot
      if (input.shootHeld) {
        p.shotCharge = Math.min(1, p.shotCharge + dt * 1.45);
      }
      if (input.shootJustReleased && p.shotCharge > 0.02) {
        this.performShot(p, p.shotCharge);
        p.shotCharge = 0;
      }
    } else {
      p.shotCharge = 0;
      // Auto-switching handles defender selection automatically — 2-button arcade feel!
      // Slide tackle on defense
      if (input.shootJustPressed) {
        const lungeDir =
          Math.hypot(input.moveX, input.moveZ) > 0.1
            ? new pc.Vec3(input.moveX, 0, input.moveZ)
            : p.facing.clone();
        p.triggerSlideTackle(lungeDir);
        this.sound.playTackle();
        const pos = p.getPosition();
        this.ball.spawnDust(pos.x, 0, pos.z, 6, 3.0);
      }
    }

    // Sensible Soccer-style aftertouch curve right after shooting!
    if (!this.ball.owner && this.aftertouchTimer > 0 && Math.abs(input.moveZ) > 0.15) {
      this.ball.spinCurve += input.moveZ * 10.5 * dt;
      this.ball.spinCurve = Math.max(-7.5, Math.min(7.5, this.ball.spinCurve));
    }

    // Allow player to immediately punt if our home goalkeeper is holding the ball
    const homeGk = this.homePlayers[0];
    if (
      homeGk &&
      this.ball.owner === homeGk &&
      homeGk.gkHoldTimer < 0.9 &&
      (input.passJustPressed || input.shootJustPressed)
    ) {
      this.clearFromGoalkeeper(homeGk, true);
    }
  }

  private handleAutoSwitchOnDefense(): void {
    // Auto-switch to the closest home defender when we do NOT own the ball
    const homeOwnsBall = this.ball.owner?.side === 'home';
    if (homeOwnsBall || this.autoSwitchCooldown > 0 || !this.activePlayer) return;
    if (this.activePlayer.tackleTimer > 0) return;

    let closest: PlayerEntity | null = null;
    let closestDist = Infinity;
    for (const candidate of this.homePlayers) {
      if (candidate.isGoalkeeper || candidate.stunTimer > 0) continue;
      const d = candidate.getPosition().distance(this.ball.position);
      if (d < closestDist) {
        closestDist = d;
        closest = candidate;
      }
    }

    const currentDist = this.activePlayer.getPosition().distance(this.ball.position);
    // Switch only if another defender is meaningfully closer (hysteresis prevents flickering)
    if (closest && closest !== this.activePlayer && closestDist + 1.8 < currentDist) {
      this.setActivePlayer(closest);
      this.autoSwitchCooldown = 0.35;
    }
  }

  private performPass(p: PlayerEntity): void {
    const pPos = p.getPosition();
    const mates = p.side === 'home' ? this.homePlayers : this.awayPlayers;
    const opps = p.side === 'home' ? this.awayPlayers : this.homePlayers;
    const attackDir = p.side === 'home' ? 1 : -1;

    let bestTarget: PlayerEntity | null = null;
    let bestScore = -Infinity;

    for (const mate of mates) {
      if (mate === p) continue;
      const mPos = mate.getPosition();
      const toMate = mPos.clone().sub(pPos);
      const dist = toMate.length();
      if (dist < 1.2) continue;

      const dir = toMate.clone().scale(1 / dist);
      const align = dir.dot(p.facing);
      if (align < -0.35) continue;

      // Measure how open this teammate is (distance to nearest opponent)
      let nearestOpp = 14;
      for (const opp of opps) {
        if (opp.isGoalkeeper) continue;
        nearestOpp = Math.min(nearestOpp, opp.getPosition().distance(mPos));
      }
      const opennessBonus = Math.min(1.6, nearestOpp * 0.22);
      const forwardBonus = (mPos.x - pPos.x) * attackDir > 1 ? 0.65 : 0;
      const score = align * 2.8 + opennessBonus + forwardBonus - dist * 0.028;

      if (score > bestScore) {
        bestScore = score;
        bestTarget = mate;
      }
    }

    let passDir: pc.Vec3;
    if (bestTarget) {
      // Lead the pass into open space ahead of moving teammate
      const leadTarget = bestTarget.getPosition().clone().add(bestTarget.velocity.clone().scale(0.25));
      passDir = leadTarget.sub(pPos).normalize();
    } else {
      passDir = p.facing.clone();
    }

    p.triggerKick();
    p.stealLockout = 0.25;
    this.ball.kick(passDir, 23.0, 0.42, 0);
    this.sound.playPass();
    if (p.side === 'home' && bestTarget && !bestTarget.isGoalkeeper) {
      this.setActivePlayer(bestTarget);
      this.autoSwitchCooldown = 0.55;
    }
  }

  private performShot(p: PlayerEntity, charge: number): void {
    const effectiveCharge = Math.max(0.25, charge);
    const shotBonus = (p.team.stats.shot - 3) * 1.8;
    const speed = 22 + effectiveCharge * 16 + shotBonus;
    // Controlled lift so shots stay crisp and under the crossbar!
    const lift = 0.9 + effectiveCharge * 2.8;

    // Steer inside the goal mouth using vertical facing bias (corners!)
    const goalX = p.side === 'home' ? PITCH_HALF_W : -PITCH_HALF_W;
    const cornerOffset = Math.max(-3.0, Math.min(3.0, p.facing.z * 3.2));
    const goalTarget = new pc.Vec3(goalX, 0, cornerOffset);
    const toGoal = goalTarget.sub(p.getPosition()).normalize();

    // Strong arcade target assist when shooting forward
    const aimBlend = p.facing.dot(toGoal) > 0.1 ? 0.72 : 0.25;
    const shotDir = p.facing.clone().scale(1 - aimBlend).add(toGoal.scale(aimBlend)).normalize();
    const curve = p.facing.z * 3.4 * effectiveCharge;

    p.triggerKick();
    p.stealLockout = 0.28;
    this.ball.kick(shotDir, speed, lift, curve);
    if (p.side === 'home') {
      this.aftertouchTimer = 0.55;
    }
    this.sound.playKick(0.55 + effectiveCharge * 0.45);

    if (effectiveCharge >= 0.78) {
      this.hitstopTimer = 0.045; // 2-3 frame hitstop
      this.triggerCameraShake(0.14, 0.2);
    }
  }

  private updateTeamAI(dt: number): void {
    const diffMult =
      this.config?.difficulty === 'HARD' ? 1.12 : this.config?.difficulty === 'EASY' ? 0.82 : 0.96;

    const updateSide = (players: PlayerEntity[], opponents: PlayerEntity[], isHome: boolean) => {
      const teamSide = isHome ? 'home' : 'away';
      const attackDir = isHome ? 1 : -1;
      const ownGoalX = isHome ? -PITCH_HALF_W + 2.2 : PITCH_HALF_W - 2.2;
      const teamHasBall = this.ball.owner?.side === teamSide;

      // IMPORTANT: Only assign a ball chaser when our team does NOT own the ball AND
      // the opposing goalkeeper is NOT holding it!
      const oppGkHolding = Boolean(
        this.ball.owner && this.ball.owner.isGoalkeeper && this.ball.owner.side !== teamSide
      );
      let chaser: PlayerEntity | null = null;
      if (!teamHasBall && !oppGkHolding) {
        let minDist = Infinity;
        for (const pl of players) {
          if (pl.isGoalkeeper || pl === this.activePlayer) continue;
          const d = pl.getPosition().distance(this.ball.position);
          if (d < minDist) {
            minDist = d;
            chaser = pl;
          }
        }
      }

      // Build list of attacking opponents to mark when defending
      const attackersToMark = opponents
        .filter((o) => !o.isGoalkeeper && o !== this.ball.owner)
        .sort((a, b) => (b.getPosition().x - a.getPosition().x) * -attackDir);
      let markIdx = 0;

      for (const pl of players) {
        if (pl === this.activePlayer) continue;
        if (pl.stunTimer > 0) {
          pl.aiState = 'STUNNED';
          pl.velocity.scale(0.86);
          continue;
        }
        if (pl.diveTimer > 0) continue;

        if (pl.isGoalkeeper) {
          pl.aiState = 'GOALKEEPER';
          this.runGoalkeeperAI(pl, isHome, diffMult);
          continue;
        }

        if (this.ball.owner === pl) {
          // CPU ball carrier dribbles toward goal, passes if pressed, shoots in range
          const goalX = isHome ? PITCH_HALF_W : -PITCH_HALF_W;
          const pos = pl.getPosition();
          const toGoal = new pc.Vec3(goalX - pos.x, 0, -pos.z * 0.55);
          const distGoal = toGoal.length();
          toGoal.normalize();

          const spd = pl.getMoveSpeed(false) * diffMult;
          pl.velocity.copy(toGoal).scale(spd);
          pl.facing.copy(toGoal);

          // Check nearest defender pressure
          let pressureDist = Infinity;
          for (const opp of opponents) {
            if (opp.isGoalkeeper) continue;
            pressureDist = Math.min(pressureDist, opp.getPosition().distance(pos));
          }

          if (pressureDist < 3.6 && distGoal > 12 && Math.random() < dt * 1.4) {
            this.performPass(pl);
            continue;
          }

          if (distGoal < 14 && Math.random() < dt * 2.2 * diffMult) {
            this.performShot(pl, 0.55 + Math.random() * 0.35);
          }
          continue;
        }

        if (pl === chaser) {
          pl.aiState = 'CHASE_BALL';
          const toBall = this.ball.position.clone().sub(pl.getPosition());
          toBall.y = 0;
          const d = toBall.length();
          if (d > 0.2) {
            toBall.scale(1 / d);
            const spd = pl.getMoveSpeed(d > 5) * diffMult;
            pl.velocity.copy(toBall).scale(spd);
            pl.facing.copy(toBall);
          }
          // Defensive tackle when pressing close to opposing carrier
          if (
            this.ball.owner &&
            this.ball.owner.side !== teamSide &&
            d < 2.6 &&
            pl.tackleCooldown <= 0 &&
            Math.random() < dt * (isHome ? 0.9 : 1.15) * diffMult
          ) {
            pl.triggerSlideTackle(toBall);
            this.sound.playTackle();
          }
        } else {
          pl.aiState = 'SUPPORT_RUN';
          let targetX: number;
          let targetZ: number;

          if (teamHasBall) {
            // Distinct offensive roles so teammates spread wide & ahead — NEVER bunch up!
            const bx = this.ball.position.x;
            const bz = this.ball.position.z;
            if (pl.index === 1) {
              // Deep trailing left outlet
              targetX = bx - attackDir * 8.5;
              targetZ = -8.5;
            } else if (pl.index === 2) {
              // Deep trailing right outlet / sweeper
              targetX = bx - attackDir * 6.5;
              targetZ = 8.5;
            } else if (pl.index === 3) {
              // Wide attacking winger stretching the pitch
              targetX = bx + attackDir * 9.5;
              targetZ = bz > 0 ? -10.5 : 10.5;
            } else {
              // High striker making runs into the opponent penalty area
              targetX = Math.max(
                -PITCH_HALF_W + 4,
                Math.min(PITCH_HALF_W - 4, bx + attackDir * 13.0)
              );
              targetZ = bz > 2 ? -3.5 : bz < -2 ? 3.5 : 2.5;
            }
          } else if (oppGkHolding) {
            // Back off cleanly outside the opponent penalty box while their GK holds the ball
            const retreatX = isHome ? PITCH_HALF_W - 14.5 : -PITCH_HALF_W + 14.5;
            targetX = retreatX + (pl.index <= 2 ? -attackDir * 5.0 : 0);
            targetZ = pl.homeAnchor.z * 0.9;
          } else {
            // Defensive marking: stay goal-side between assigned attacker and own goal!
            const markTarget = attackersToMark[markIdx % Math.max(1, attackersToMark.length)];
            markIdx += 1;
            if (markTarget) {
              const mp = markTarget.getPosition();
              const goalSideFactor = pl.index <= 2 ? 0.3 : 0.45;
              targetX = mp.x + (ownGoalX - mp.x) * goalSideFactor;
              targetZ = mp.z * 0.85;
            } else {
              const coverRatio = pl.index <= 2 ? 0.35 : 0.58;
              targetX = ownGoalX + (this.ball.position.x - ownGoalX) * coverRatio;
              targetZ = pl.homeAnchor.z * 0.65 + this.ball.position.z * 0.35;
            }
          }

          // Separation repulsion from carrier and teammates to guarantee crisp spacing
          let repX = 0;
          let repZ = 0;
          const myPos = pl.getPosition();
          for (const other of players) {
            if (other === pl || other.isGoalkeeper) continue;
            const dx = myPos.x - other.getPosition().x;
            const dz = myPos.z - other.getPosition().z;
            const dist = Math.hypot(dx, dz);
            const minSep = other === this.activePlayer && teamHasBall ? 7.2 : 5.4;
            if (dist > 0.01 && dist < minSep) {
              const push = (minSep - dist) * 1.15;
              repX += (dx / dist) * push;
              repZ += (dz / dist) * push;
            }
          }

          targetX = Math.max(-PITCH_HALF_W + 3, Math.min(PITCH_HALF_W - 3, targetX + repX));
          targetZ = Math.max(-PITCH_HALF_D + 2, Math.min(PITCH_HALF_D - 2, targetZ + repZ));

          const toTarget = new pc.Vec3(targetX - myPos.x, 0, targetZ - myPos.z);
          const d = toTarget.length();
          if (d > 0.65) {
            toTarget.scale(1 / d);
            pl.velocity.copy(toTarget).scale(pl.getMoveSpeed(d > 7.5) * 0.94);
            pl.facing.copy(toTarget);
          } else {
            pl.velocity.set(0, 0, 0);
            const toBall = new pc.Vec3(
              this.ball.position.x - myPos.x,
              0,
              this.ball.position.z - myPos.z
            );
            if (toBall.lengthSq() > 0.1) pl.facing.copy(toBall.normalize());
          }
        }
      }
    };

    updateSide(this.homePlayers, this.awayPlayers, true);
    updateSide(this.awayPlayers, this.homePlayers, false);
  }

  private clearFromGoalkeeper(gk: PlayerEntity, isHome: boolean): void {
    const mates = isHome ? this.homePlayers : this.awayPlayers;
    const opps = isHome ? this.awayPlayers : this.homePlayers;
    const gkPos = gk.getPosition();
    const attackDir = isHome ? 1 : -1;

    // Pick the MOST OPEN teammate (preferring forward wing/midfield options)
    let bestMate: PlayerEntity | null = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      if (mate === gk || mate.isGoalkeeper) continue;
      const mp = mate.getPosition();
      let minOppDist = 20;
      for (const opp of opps) {
        if (opp.isGoalkeeper) continue;
        minOppDist = Math.min(minOppDist, opp.getPosition().distance(mp));
      }
      const forwardProgress = (mp.x - gkPos.x) * attackDir * 0.12;
      const score = minOppDist * 2.0 + forwardProgress;
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    }

    let clearDir: pc.Vec3;
    if (bestMate) {
      const leadTarget = bestMate.getPosition().clone().add(bestMate.velocity.clone().scale(0.22));
      clearDir = leadTarget.sub(gkPos).normalize();
    } else {
      clearDir = new pc.Vec3(attackDir, 0, (Math.random() - 0.5) * 0.5);
    }

    gk.gkHoldTimer = 0;
    gk.stealLockout = 0.55;
    gk.triggerKick();
    this.ball.kick(clearDir, 22.0, 2.2, 0);
    this.sound.playKick(0.8);
    if (isHome && bestMate) {
      this.setActivePlayer(bestMate);
      this.autoSwitchCooldown = 0.55;
    }
  }

  private runGoalkeeperAI(gk: PlayerEntity, isHome: boolean, diffMult: number): void {
    const goalX = isHome ? -PITCH_HALF_W + 1.4 : PITCH_HALF_W - 1.4;
    const pos = gk.getPosition();

    // If holding the caught ball, stand tall briefly and then punt upfield
    if (this.ball.owner === gk) {
      gk.velocity.set(0, 0, 0);
      gk.facing.set(isHome ? 1 : -1, 0, 0);
      if (gk.gkHoldTimer <= 0) {
        this.clearFromGoalkeeper(gk, isHome);
      }
      return;
    }

    const targetZ = Math.max(-3.0, Math.min(3.0, this.ball.position.z * 0.62));
    const dz = targetZ - pos.z;
    const dx = goalX - pos.x;

    gk.facing.set(isHome ? 1 : -1, 0, 0);
    // Slightly slower tracking so well-placed corner shots can beat the keeper!
    gk.velocity.set(dx * 3.5, 0, Math.max(-1, Math.min(1, dz * 2.1)) * 4.8 * diffMult);

    // Dive when fast shot enters penalty box
    const inBox = isHome
      ? this.ball.position.x < -PITCH_HALF_W + 8
      : this.ball.position.x > PITCH_HALF_W - 8;
    const ballSpeed = Math.hypot(this.ball.velocity.x, this.ball.velocity.z);
    if (!this.ball.owner && inBox && ballSpeed > 15 && Math.abs(dz) > 0.95) {
      gk.triggerGoalieDive(dz);
    }
  }

  private handleBallOwnershipAndTackles(): void {
    const allPlayers = [...this.homePlayers, ...this.awayPlayers];

    // Check slide tackle hits against ball owner (goalkeepers holding ball are protected!)
    for (const tackler of allPlayers) {
      if (tackler.tackleTimer <= 0) continue;
      for (const target of allPlayers) {
        if (target.side === tackler.side || target.stunTimer > 0 || target.isGoalkeeper) continue;
        if (tackler.getPosition().distance(target.getPosition()) < 1.3) {
          target.stunTimer = 0.95;
          target.stealLockout = 1.0;
          if (this.ball.owner === target) {
            this.ball.owner = tackler;
            this.hitstopTimer = 0.04;
            this.triggerCameraShake(0.15, 0.18);
          }
          const tp = target.getPosition();
          this.ball.spawnDust(tp.x, 0, tp.z, 6, 3.0);
        }
      }
    }

    // Ball capture / goalkeeper catch
    if (this.ball.position.y > 1.85) return;

    const ballSpeed = Math.hypot(this.ball.velocity.x, this.ball.velocity.z);
    for (const pl of allPlayers) {
      if (pl.stunTimer > 0 || pl.stealLockout > 0) continue;
      const dist = pl.getPosition().distance(this.ball.position);

      if (pl.isGoalkeeper) {
        if (this.ball.owner) continue;
        // Saveable keeper: tighter radius and cannot catch blazing corner shots high or wide
        const canReachHeight = this.ball.position.y < 1.45;
        const tooFastCorner = ballSpeed > 27 && Math.abs(this.ball.position.z - pl.getPosition().z) > 0.55;
        if (canReachHeight && !tooFastCorner && dist < 0.96) {
          // Catch and hold cleanly before clearing!
          this.ball.owner = pl;
          pl.gkHoldTimer = 1.15;
          pl.velocity.set(0, 0, 0);
          this.sound.playCatch();
          return;
        }
        continue;
      }

      const captureRadius = pl.side === 'home' && ballSpeed < 22 ? 1.32 : 1.15;
      if (dist < captureRadius && !this.ball.owner) {
        this.ball.owner = pl;
        if (pl.side === 'home' && pl !== this.activePlayer) {
          this.setActivePlayer(pl);
          this.autoSwitchCooldown = 0.3;
        }
        return;
      }
    }
  }

  private handleGoal(scoringSide: 'home' | 'away'): void {
    if (this.phase === 'GOAL_CELEBRATION') return;
    if (scoringSide === 'home') {
      this.homeScore += 1;
      this.goalBannerText = `GOAL! ${this.config?.homeTeam.name.toUpperCase() ?? 'HOME'}`;
    } else {
      this.awayScore += 1;
      this.goalBannerText = `GOAL! ${this.config?.awayTeam.name.toUpperCase() ?? 'CPU'}`;
    }
    this.phase = 'GOAL_CELEBRATION';
    this.phaseTimer = 2.4;
    this.stadium.spawnGoalConfetti(
      scoringSide === 'home' ? PITCH_HALF_W - 1 : -PITCH_HALF_W + 1,
      this.ball.position.z
    );
    this.sound.playNetSwish();
    this.sound.playWhistle(true);
    this.sound.playCheer();
    this.triggerCameraShake(0.32, 0.55);
  }

  private triggerCameraShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private updateCamera(dt: number): void {
    const targetX = Math.max(-11, Math.min(11, this.ball.position.x * 0.55));
    const targetZ = Math.max(-5, Math.min(6, this.ball.position.z * 0.45));
    this.camFocus.x += (targetX - this.camFocus.x) * Math.min(1, dt * 4.5);
    this.camFocus.z += (targetZ - this.camFocus.z) * Math.min(1, dt * 4.5);

    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }

    let camPosX = this.camFocus.x;
    let camPosY = 15.8;
    let camPosZ = this.camFocus.z + 23.0;
    let lookX = this.camFocus.x;
    let lookY = 0.5;
    let lookZ = this.camFocus.z;

    if (this.cameraView === 'CLOSE') {
      camPosX = this.ball.position.x * 0.78;
      camPosY = 9.2;
      camPosZ = this.ball.position.z * 0.75 + 14.5;
      lookX = this.ball.position.x * 0.85;
      lookZ = this.ball.position.z * 0.75;
    } else if (this.cameraView === 'HIGH') {
      camPosX = this.camFocus.x * 0.35;
      camPosY = 27.5;
      camPosZ = 16.5;
      lookX = this.camFocus.x * 0.35;
      lookZ = 0;
    } else if (this.cameraView === 'ENDLINE') {
      camPosX = -PITCH_HALF_W - 14.5;
      camPosY = 13.5;
      camPosZ = this.ball.position.z * 0.45;
      lookX = this.ball.position.x * 0.6 + 6;
      lookZ = this.ball.position.z * 0.35;
    }

    this.cameraEntity.setLocalPosition(camPosX + sx, camPosY + sy, camPosZ);
    this.cameraEntity.lookAt(lookX, lookY, lookZ);
  }

  private emitHudState(): void {
    if (!this.config) return;

    // Convert elapsed real seconds into 45:00 / 90:00 arcade match clock
    const halfDur = this.config.halfMinutes * 60;
    const frac = Math.min(1, this.elapsedHalfSeconds / halfDur);
    const totalMatchMinutes = (this.half === 1 ? 0 : 45) + frac * 45;
    const mins = Math.floor(totalMatchMinutes);
    const secs = Math.floor((totalMatchMinutes - mins) * 60);
    const clockDisplay = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    // Project active player world position to exact viewport % matching the letterboxed canvas!
    let screenX = 50;
    let screenY = 50;
    let visible = false;
    const cam = this.cameraEntity.camera;
    if (this.activePlayer && cam) {
      const worldPos = this.activePlayer.getPosition().clone();
      worldPos.y = 0.05;
      const projected = new pc.Vec3();
      cam.worldToScreen(worldPos, projected);
      const cw = this.app.graphicsDevice.width || 640;
      const ch = this.app.graphicsDevice.height || 360;
      const canvasEl = this.app.graphicsDevice.canvas as HTMLCanvasElement;
      const rect = canvasEl.getBoundingClientRect();
      const vw = window.innerWidth || rect.width || 1;
      const vh = window.innerHeight || rect.height || 1;
      const px = rect.left + (projected.x / cw) * rect.width;
      const py = rect.top + (projected.y / ch) * rect.height;
      screenX = (px / vw) * 100;
      screenY = (py / vh) * 100;
      visible = projected.z > 0 && screenX > 2 && screenX < 98 && screenY > 5 && screenY < 94;
    }

    const radarDots: RadarDot[] = [
      ...this.homePlayers.map((pl) => ({
        x: pl.getPosition().x / PITCH_HALF_W,
        z: pl.getPosition().z / PITCH_HALF_D,
        kind: (pl === this.activePlayer ? 'active' : 'home') as RadarDot['kind']
      })),
      ...this.awayPlayers.map((pl) => ({
        x: pl.getPosition().x / PITCH_HALF_W,
        z: pl.getPosition().z / PITCH_HALF_D,
        kind: 'away' as const
      })),
      {
        x: this.ball.position.x / PITCH_HALF_W,
        z: this.ball.position.z / PITCH_HALF_D,
        kind: 'ball'
      }
    ];

    this.onHudUpdate({
      phase: this.phase,
      half: this.half,
      clockDisplay,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      activePlayer: {
        name: this.activePlayer?.surname ?? '',
        number: this.activePlayer?.jerseyNumber ?? 10,
        teamSide: 'home',
        screenX,
        screenY,
        shotCharge: this.activePlayer?.shotCharge ?? 0,
        stamina: this.activePlayer?.stamina ?? 1,
        hasBall: this.ball.owner === this.activePlayer && this.activePlayer !== null,
        visible
      },
      radarDots,
      goalBannerText: this.goalBannerText
    });
  }
}
