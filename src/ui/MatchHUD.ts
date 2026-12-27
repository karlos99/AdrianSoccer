import type { SoundEngine } from '../audio/SoundEngine';
import adrianFaceUrl from '../assets/adrian_face.png';
import adrianKickingUrl from '../assets/adrian_kicking.png';
import type { CameraView, MatchConfig, MatchHudState, RadarDot, TimeOfDay, WeatherType } from '../types/game';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTabletOrMobileUA = /iPad|iPhone|iPod|Android|Tablet|Silk|PlayBook|Kindle/i.test(ua);
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const hasCoarsePointer =
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    Boolean(window.matchMedia?.('(any-pointer: coarse)').matches);
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return isTabletOrMobileUA || isIPadOS || hasCoarsePointer || hasTouch;
}
export class MatchHUD {
  private root: HTMLElement;
  private sound: SoundEngine;
  private config: MatchConfig | null = null;

  private clockEl!: HTMLElement;
  private halfEl!: HTMLElement;
  private scoreEl!: HTMLElement;
  private goalBannerEl!: HTMLElement;
  private indicatorEl!: HTMLElement;
  private playerNameEl!: HTMLElement;
  private shotPowerWrapEl!: HTMLElement;
  private shotPowerCells: HTMLElement[] = [];
  private radarCtx!: CanvasRenderingContext2D;
  private modalHostEl!: HTMLElement;

  private onTogglePause: () => void;
  private onQuitToMenu: () => void;
  private onTouchChange: (
    moveX: number,
    moveZ: number,
    passDown: boolean,
    shootDown: boolean,
    sprintDown: boolean
  ) => void;
  private onCycleCamera: () => CameraView;
  private onAtmosphereChange: (timeOfDay: TimeOfDay, weather: WeatherType) => void;

  private currentTimeOfDay: TimeOfDay = 'DUSK';
  private currentWeather: WeatherType = 'CLEAR';
  private currentCamera: CameraView = 'BROADCAST';

  private touchEnabled = false;
  private touchMove = { x: 0, z: 0 };
  private touchPass = false;
  private touchShoot = false;
  private touchDash = false;
  private touchControlsEl!: HTMLElement;
  private touchPassBtn!: HTMLButtonElement;
  private touchShootBtn!: HTMLButtonElement;

  public constructor(
    root: HTMLElement,
    sound: SoundEngine,
    onTogglePause: () => void,
    onQuitToMenu: () => void,
    onTouchChange: (
      moveX: number,
      moveZ: number,
      passDown: boolean,
      shootDown: boolean,
      sprintDown: boolean
    ) => void,
    onCycleCamera: () => CameraView,
    onAtmosphereChange: (timeOfDay: TimeOfDay, weather: WeatherType) => void
  ) {
    this.root = root;
    this.sound = sound;
    this.onTogglePause = onTogglePause;
    this.onQuitToMenu = onQuitToMenu;
    this.onTouchChange = onTouchChange;
    this.onCycleCamera = onCycleCamera;
    this.onAtmosphereChange = onAtmosphereChange;
    this.touchEnabled = detectTouchDevice();
  }

  public mount(config: MatchConfig): void {
    this.config = config;
    this.currentTimeOfDay = config.timeOfDay;
    this.currentWeather = config.weather;
    const { homeTeam, awayTeam } = config;

    this.root.innerHTML = `
      <div class="match-hud">
        <!-- Top Center Scoreboard (ref_02) -->
        <div class="scoreboard-top">
          <div class="scoreboard-main">
            <div class="sb-team">
              <img class="flag-img-sm" src="${homeTeam.flagSvg}" alt="${homeTeam.code}" />
              <span>${homeTeam.code}</span>
            </div>
            <div class="sb-score" id="hud-score">0 - 0</div>
            <div class="sb-team">
              <span>${awayTeam.code}</span>
              <img class="flag-img-sm" src="${awayTeam.flagSvg}" alt="${awayTeam.code}" />
            </div>
          </div>
          <div class="sb-clock" id="hud-clock">00:00</div>
          <div class="sb-half" id="hud-half">1ST HALF</div>
        </div>

        <!-- Top Right Controls -->
        <div class="controls-hint-bar">
          <button class="arcade-btn" id="btn-cam">CAM: ${this.currentCamera.slice(0, 4)}</button>
          <button class="arcade-btn" id="btn-sky-hud">${this.currentTimeOfDay}</button>
          <button class="arcade-btn" id="btn-wx-hud">${this.currentWeather}</button>
          <button class="arcade-btn" id="btn-touch">${this.touchEnabled ? 'TOUCH: ON' : 'TOUCH'}</button>
          <button class="arcade-btn" id="btn-mute">${this.sound.muted ? 'MUTE' : 'SFX'}</button>
          <button class="arcade-btn" id="btn-pause">II</button>
        </div>

        <!-- Diegetic Player Indicator -->
        <div class="player-indicator" id="hud-indicator" style="display:none;">
          <div class="player-arrow"></div>
          <div class="player-name-tag" id="hud-player-name"></div>
          <div class="shot-power-wrap" id="hud-shot-wrap" style="display:none;">
            <span>SHOT POWER</span>
            <div class="shot-power-bar" id="hud-shot-cells">
              ${Array.from({ length: 8 }, () => '<div class="shot-power-cell"></div>').join('')}
            </div>
          </div>
        </div>

        <!-- Goal / Halftime Banner -->
        <div class="goal-banner" id="hud-goal-banner" style="display:none;">
          <img src="${adrianKickingUrl}" alt="Adrian" class="banner-sprite pixel-sprite" />
          <span id="hud-goal-text"></span>
        </div>

        <!-- Mobile On-Screen Touch Controls -->
        <div class="touch-controls" id="hud-touch-controls" style="display:${this.touchEnabled ? 'block' : 'none'};">
          <div class="touch-joystick-zone" id="touch-joystick">
            <div class="touch-joystick-nub" id="touch-joystick-nub"></div>
          </div>
          <div class="touch-actions-zone">
            <button class="touch-btn touch-btn-dash" id="touch-btn-dash">DASH</button>
            <button class="touch-btn touch-btn-pass" id="touch-btn-pass">PASS</button>
            <button class="touch-btn touch-btn-shoot" id="touch-btn-shoot">SHOOT</button>
          </div>
        </div>

        <!-- Bottom Corners + Tactical Radar Minimap -->
        <div class="hud-corner-left">
          <img class="hud-avatar-sm pixel-sprite" src="${adrianFaceUrl}" alt="Adrian" />
          <img class="flag-img-sm" src="${homeTeam.flagSvg}" alt="${homeTeam.code}" />
          <span>P1 - ${homeTeam.code}</span>
        </div>

        <div class="radar-wrap">
          <canvas class="radar-canvas" id="hud-radar" width="160" height="92"></canvas>
        </div>

        <div class="hud-corner-right">
          <span>CPU - ${awayTeam.code}</span>
          <img class="flag-img-sm" src="${awayTeam.flagSvg}" alt="${awayTeam.code}" />
        </div>

        <div id="hud-modal-host"></div>
      </div>
    `;

    this.clockEl = this.root.querySelector('#hud-clock')!;
    this.halfEl = this.root.querySelector('#hud-half')!;
    this.scoreEl = this.root.querySelector('#hud-score')!;
    this.goalBannerEl = this.root.querySelector('#hud-goal-banner')!;
    this.indicatorEl = this.root.querySelector('#hud-indicator')!;
    this.playerNameEl = this.root.querySelector('#hud-player-name')!;
    this.shotPowerWrapEl = this.root.querySelector('#hud-shot-wrap')!;
    this.shotPowerCells = Array.from(this.root.querySelectorAll('#hud-shot-cells .shot-power-cell'));
    this.modalHostEl = this.root.querySelector('#hud-modal-host')!;

    const radarCanvas = this.root.querySelector<HTMLCanvasElement>('#hud-radar')!;
    this.radarCtx = radarCanvas.getContext('2d')!;

    this.root.querySelector('#btn-pause')?.addEventListener('click', () => {
      this.sound.playMenuBlip(420);
      this.onTogglePause();
    });
    this.root.querySelector('#btn-cam')?.addEventListener('click', (e) => {
      this.sound.playMenuBlip(600);
      this.currentCamera = this.onCycleCamera();
      (e.currentTarget as HTMLButtonElement).textContent = `CAM: ${this.currentCamera.slice(0, 4)}`;
    });
    this.root.querySelector('#btn-sky-hud')?.addEventListener('click', (e) => {
      this.sound.playMenuBlip(520);
      const order: TimeOfDay[] = ['DAY', 'DUSK', 'NIGHT'];
      this.currentTimeOfDay = order[(order.indexOf(this.currentTimeOfDay) + 1) % order.length];
      (e.currentTarget as HTMLButtonElement).textContent = this.currentTimeOfDay;
      this.onAtmosphereChange(this.currentTimeOfDay, this.currentWeather);
    });
    this.root.querySelector('#btn-wx-hud')?.addEventListener('click', (e) => {
      this.sound.playMenuBlip(540);
      const order: WeatherType[] = ['CLEAR', 'RAIN', 'SNOW'];
      this.currentWeather = order[(order.indexOf(this.currentWeather) + 1) % order.length];
      (e.currentTarget as HTMLButtonElement).textContent = this.currentWeather;
      this.onAtmosphereChange(this.currentTimeOfDay, this.currentWeather);
    });
    this.root.querySelector('#btn-mute')?.addEventListener('click', (e) => {
      this.sound.muted = !this.sound.muted;
      this.sound.syncMute();
      (e.currentTarget as HTMLButtonElement).textContent = this.sound.muted ? 'MUTE' : 'SFX';
    });

    this.touchControlsEl = this.root.querySelector('#hud-touch-controls')!;
    this.touchPassBtn = this.root.querySelector('#touch-btn-pass')!;
    this.touchShootBtn = this.root.querySelector('#touch-btn-shoot')!;

    this.root.querySelector('#btn-touch')?.addEventListener('click', (e) => {
      this.touchEnabled = !this.touchEnabled;
      this.touchControlsEl.style.display = this.touchEnabled ? 'block' : 'none';
      (e.currentTarget as HTMLButtonElement).textContent = this.touchEnabled ? 'TOUCH: ON' : 'TOUCH';
      if (!this.touchEnabled) {
        this.touchMove = { x: 0, z: 0 };
        this.touchPass = false;
        this.touchShoot = false;
        this.touchDash = false;
        this.pushTouch();
      }
    });

    this.bindTouchControls();

    // Auto-reveal touch controls if a user taps the screen on a hybrid/tablet device
    const onFirstTouch = () => {
      if (!this.touchEnabled && this.touchControlsEl) {
        this.touchEnabled = true;
        this.touchControlsEl.style.display = 'block';
        const btn = this.root.querySelector('#btn-touch');
        if (btn) btn.textContent = 'TOUCH: ON';
      }
      window.removeEventListener('touchstart', onFirstTouch);
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true });
  }

  private pushTouch(): void {
    this.onTouchChange(
      this.touchMove.x,
      this.touchMove.z,
      this.touchPass,
      this.touchShoot,
      this.touchDash
    );
  }

  private bindTouchControls(): void {
    const joy = this.root.querySelector<HTMLElement>('#touch-joystick');
    const nub = this.root.querySelector<HTMLElement>('#touch-joystick-nub');
    if (joy && nub) {
      let activePointerId: number | null = null;
      const updateFromEvent = (e: PointerEvent) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        nub.style.transform = `translate(${dx}px, ${dy}px)`;
        const nx = dx / maxR;
        const nz = dy / maxR;
        const mag = Math.hypot(nx, nz);
        if (mag < 0.14) {
          this.touchMove.x = 0;
          this.touchMove.z = 0;
        } else {
          this.touchMove.x = nx;
          this.touchMove.z = nz;
        }
        this.pushTouch();
      };

      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        activePointerId = e.pointerId;
        joy.setPointerCapture(e.pointerId);
        updateFromEvent(e);
      });
      joy.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activePointerId) return;
        e.preventDefault();
        updateFromEvent(e);
      });
      const resetJoy = (e: PointerEvent) => {
        if (e.pointerId !== activePointerId) return;
        activePointerId = null;
        nub.style.transform = 'translate(0px, 0px)';
        this.touchMove.x = 0;
        this.touchMove.z = 0;
        this.pushTouch();
      };
      joy.addEventListener('pointerup', resetJoy);
      joy.addEventListener('pointercancel', resetJoy);
    }

    const bindAction = (el: HTMLElement | null, setter: (down: boolean) => void) => {
      if (!el) return;
      const down = (e: PointerEvent) => {
        e.preventDefault();
        this.sound.unlock();
        el.setPointerCapture(e.pointerId);
        el.classList.add('active');
        setter(true);
        this.pushTouch();
      };
      const up = (e: PointerEvent) => {
        e.preventDefault();
        el.classList.remove('active');
        setter(false);
        this.pushTouch();
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

    bindAction(this.touchPassBtn, (v) => {
      this.touchPass = v;
    });
    bindAction(this.touchShootBtn, (v) => {
      this.touchShoot = v;
    });
    bindAction(this.root.querySelector('#touch-btn-dash'), (v) => {
      this.touchDash = v;
    });
  }

  public update(state: MatchHudState): void {
    if (!this.config) return;
    this.scoreEl.textContent = `${state.homeScore} - ${state.awayScore}`;
    this.clockEl.textContent = state.clockDisplay;
    this.halfEl.textContent = state.half === 1 ? '1ST HALF' : '2ND HALF';

    if (state.goalBannerText) {
      this.goalBannerEl.style.display = 'flex';
      const textEl = this.goalBannerEl.querySelector('#hud-goal-text');
      if (textEl) textEl.textContent = state.goalBannerText;
    } else {
      this.goalBannerEl.style.display = 'none';
    }

    if (state.activePlayer.visible) {
      this.indicatorEl.style.display = 'flex';
      this.indicatorEl.style.left = `${state.activePlayer.screenX}%`;
      this.indicatorEl.style.top = `${Math.min(86, state.activePlayer.screenY + 3)}%`;
      this.playerNameEl.textContent = state.activePlayer.name;

      if (state.activePlayer.shotCharge > 0.02) {
        this.shotPowerWrapEl.style.display = 'flex';
        const lit = Math.ceil(state.activePlayer.shotCharge * 8);
        this.shotPowerCells.forEach((cell, i) => {
          cell.className = 'shot-power-cell';
          if (i < lit) {
            cell.classList.add(i < 3 ? 'on-low' : i < 6 ? 'on-mid' : 'on-high');
          }
        });
      } else {
        this.shotPowerWrapEl.style.display = 'none';
      }
    } else {
      this.indicatorEl.style.display = 'none';
    }

    if (this.touchPassBtn && this.touchShootBtn) {
      this.touchPassBtn.textContent = state.activePlayer.hasBall ? 'PASS' : 'SWITCH';
      this.touchShootBtn.textContent = state.activePlayer.hasBall ? 'SHOOT' : 'TACKLE';
    }

    this.drawRadar(state.radarDots);
  }

  private drawRadar(dots: RadarDot[]): void {
    const ctx = this.radarCtx;
    const w = 160;
    const h = 92;
    ctx.clearRect(0, 0, w, h);

    // Pitch lines
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(w / 2, 4);
    ctx.lineTo(w / 2, h - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(4, 24, 18, h - 48);
    ctx.strokeRect(w - 22, 24, 18, h - 48);

    // Dots
    for (const d of dots) {
      const px = 4 + ((d.x + 1) * 0.5) * (w - 8);
      const py = 4 + ((d.z + 1) * 0.5) * (h - 8);
      ctx.beginPath();
      if (d.kind === 'ball') {
        ctx.fillStyle = '#ffffff';
        ctx.arc(px, py, 3, 0, Math.PI * 2);
      } else if (d.kind === 'active') {
        ctx.fillStyle = '#ffe259';
        ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      } else if (d.kind === 'home') {
        ctx.fillStyle = '#48e548';
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      } else {
        ctx.fillStyle = '#57d8ff';
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  public updateCameraLabel(cam: CameraView): void {
    this.currentCamera = cam;
    const btn = this.root.querySelector('#btn-cam');
    if (btn) btn.textContent = `CAM: ${cam.slice(0, 4)}`;
  }

  public showPauseModal(paused: boolean): void {
    if (!paused) {
      this.modalHostEl.innerHTML = '';
      return;
    }
    this.modalHostEl.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <img src="${adrianKickingUrl}" alt="Adrian" class="modal-hero-sprite pixel-sprite" />
          <div class="modal-title">MATCH PAUSED</div>
          <div class="modal-sub">
            MOVE: WASD / ARROWS / TOUCH<br/>
            PASS / SWITCH: J or Z<br/>
            SHOOT (HOLD) / TACKLE: K, X, SPACE<br/>
            DASH: SHIFT or L • CAM: V
          </div>
          <div class="modal-actions">
            <button class="arcade-btn primary" id="modal-resume">RESUME</button>
            <button class="arcade-btn" id="modal-quit">TEAM SELECT</button>
          </div>
        </div>
      </div>
    `;
    this.modalHostEl.querySelector('#modal-resume')?.addEventListener('click', () => this.onTogglePause());
    this.modalHostEl.querySelector('#modal-quit')?.addEventListener('click', () => this.onQuitToMenu());
  }

  public showFullTimeModal(
    title: string,
    summary: string,
    primaryLabel: string,
    onPrimary: () => void
  ): void {
    this.modalHostEl.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <div class="modal-title-row">
            <img src="${adrianFaceUrl}" alt="Adrian" class="modal-avatar pixel-sprite" />
            <div class="modal-title">${title}</div>
          </div>
          <div class="modal-sub">${summary}</div>
          <img src="${adrianKickingUrl}" alt="Adrian" class="modal-hero-sprite pixel-sprite" />
          <div class="modal-actions">
            <button class="arcade-btn primary" id="modal-primary">${primaryLabel}</button>
            <button class="arcade-btn" id="modal-quit">TEAM SELECT</button>
          </div>
        </div>
      </div>
    `;
    this.modalHostEl.querySelector('#modal-primary')?.addEventListener('click', onPrimary);
    this.modalHostEl.querySelector('#modal-quit')?.addEventListener('click', () => this.onQuitToMenu());
  }
}
