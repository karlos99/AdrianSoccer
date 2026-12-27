import type { SoundEngine } from '../audio/SoundEngine';
import adrianFaceUrl from '../assets/adrian_face.png';
import adrianKickingUrl from '../assets/adrian_kicking.png';
import { getTeamByCode, TEAMS } from '../data/teams';
import type { Difficulty, MatchConfig, MatchMode, StadiumId, TeamData, TimeOfDay, WeatherType } from '../types/game';

function renderPixelPlayerSvg(team: TeamData): string {
  const { primary, secondary, shorts, socks, skinTone, hairColor, striped } = team.kit;
  const stripeSvg = striped
    ? `<rect x="10" y="13" width="2" height="9" fill="${secondary}"/><rect x="14" y="13" width="2" height="9" fill="${secondary}"/><rect x="18" y="13" width="1" height="9" fill="${secondary}"/>`
    : `<rect x="10" y="13" width="8" height="2" fill="${secondary}"/><rect x="16" y="16" width="2.4" height="2.4" fill="${secondary}"/>`;

  return `
    <svg class="pixel-player-svg" viewBox="0 0 30 40" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">
      <!-- Shadow -->
      <ellipse cx="14" cy="36.5" rx="9.5" ry="2.2" fill="rgba(0,0,0,0.48)"/>
      <!-- Hair & Head -->
      <rect x="10" y="2" width="8" height="2.5" fill="${hairColor}"/>
      <rect x="9" y="4" width="1" height="2" fill="${hairColor}"/>
      <rect x="18" y="4" width="1" height="2" fill="${hairColor}"/>
      <rect x="10" y="4.5" width="8" height="7" fill="${skinTone}"/>
      <!-- Eyebrows & Eyes -->
      <rect x="11" y="6.2" width="2" height="0.8" fill="${hairColor}"/>
      <rect x="15" y="6.2" width="2" height="0.8" fill="${hairColor}"/>
      <rect x="11.2" y="7" width="1.6" height="1.8" fill="#181818"/>
      <rect x="15.2" y="7" width="1.6" height="1.8" fill="#181818"/>
      <rect x="11.2" y="7" width="0.7" height="0.7" fill="#fff"/>
      <rect x="15.2" y="7" width="0.7" height="0.7" fill="#fff"/>
      <rect x="12.6" y="9.8" width="2.8" height="0.8" fill="#7a3e30"/>
      <!-- Neck -->
      <rect x="12" y="11.5" width="4" height="1.8" fill="${skinTone}"/>
      <!-- Torso & Sleeves -->
      <rect x="6.5" y="13" width="15" height="4.5" fill="${primary}"/>
      <rect x="9" y="13" width="10" height="9.5" fill="${primary}"/>
      ${stripeSvg}
      <text x="12.5" y="20.5" font-family="monospace" font-size="5" font-weight="bold" fill="#111" text-anchor="middle" opacity="0.65">10</text>
      <!-- Arms -->
      <rect x="5.5" y="17.5" width="3" height="5" fill="${skinTone}"/>
      <rect x="19.5" y="17.5" width="3" height="5" fill="${skinTone}"/>
      <!-- Shorts -->
      <rect x="9" y="22.5" width="10" height="5" fill="${shorts}"/>
      <rect x="13.5" y="25.5" width="1" height="2" fill="rgba(0,0,0,0.35)"/>
      <!-- Legs & Striped Socks -->
      <rect x="9" y="27.5" width="4" height="3" fill="${skinTone}"/>
      <rect x="15" y="27.5" width="4" height="3" fill="${skinTone}"/>
      <rect x="9" y="30.5" width="4" height="4" fill="${socks}"/>
      <rect x="15" y="30.5" width="4" height="4" fill="${socks}"/>
      <rect x="9" y="31" width="4" height="1" fill="${secondary}"/>
      <rect x="15" y="31" width="4" height="1" fill="${secondary}"/>
      <!-- Boots -->
      <rect x="8" y="34.5" width="5.2" height="2.2" fill="#111"/>
      <rect x="14.8" y="34.5" width="5.2" height="2.2" fill="#111"/>
      <rect x="8" y="36.2" width="5.2" height="0.7" fill="#555"/>
      <rect x="14.8" y="36.2" width="5.2" height="0.7" fill="#555"/>
      <!-- Classic Soccer Ball -->
      <circle cx="24" cy="33.5" r="3.8" fill="#f8f9fa" stroke="#111" stroke-width="0.9"/>
      <polygon points="24,31.2 25.6,32.5 25,34.4 23,34.4 22.4,32.5" fill="#14171c"/>
    </svg>
  `;
}

function renderStatRow(label: string, val: number): string {
  const pips = Array.from({ length: 5 }, (_, i) => `<div class="stat-pip ${i < val ? 'filled' : ''}"></div>`).join('');
  return `
    <div class="stat-row">
      <span>${label}</span>
      <div class="stat-bars">${pips}</div>
      <span>${val}/5</span>
    </div>
  `;
}

export class TeamSelectUI {
  private root: HTMLElement;
  private sound: SoundEngine;
  private onStartMatch: (cfg: MatchConfig) => void;
  private onPreviewAtmosphere: (timeOfDay: TimeOfDay, weather: WeatherType) => void;
  private onPreviewStadium: (stadium: StadiumId) => void;

  private p1Code = 'BRA';
  private cpuCode = 'MEX';
  private pickingFor: 'P1' | 'CPU' = 'P1';
  private page: 0 | 1 = 0;
  private halfMinutes = 3;
  private difficulty: Difficulty = 'NORMAL';
  private mode: MatchMode = 'EXHIBITION';
  private timeOfDay: TimeOfDay = 'DUSK';
  private weather: WeatherType = 'CLEAR';
  private stadium: StadiumId = 'AZTECA';

  public constructor(
    root: HTMLElement,
    sound: SoundEngine,
    onStartMatch: (cfg: MatchConfig) => void,
    onPreviewAtmosphere: (timeOfDay: TimeOfDay, weather: WeatherType) => void,
    onPreviewStadium: (stadium: StadiumId) => void
  ) {
    this.root = root;
    this.sound = sound;
    this.onStartMatch = onStartMatch;
    this.onPreviewAtmosphere = onPreviewAtmosphere;
    this.onPreviewStadium = onPreviewStadium;
  }

  public show(): void {
    this.render();
  }

  private render(): void {
    const p1 = getTeamByCode(this.p1Code);
    const cpu = getTeamByCode(this.cpuCode);
    const pageTeams = TEAMS.slice(this.page * 16, this.page * 16 + 16);

    this.root.innerHTML = `
      <div class="team-select-screen interactive">
        <div class="ts-header">
          <div class="ts-logo-row">
            <div class="adrian-kicking-badge">
              <img src="${adrianKickingUrl}" alt="Adrian kicking" class="pixel-sprite" />
            </div>
            <div class="ts-logo">ADRIAN'S<br/>SOCCER GAME</div>
            <div class="adrian-face-badge">
              <img src="${adrianFaceUrl}" alt="Adrian" class="pixel-sprite" />
            </div>
          </div>
          <div class="ts-subtitle">ARCADE EDITION • 32 NATIONAL TEAMS</div>
        </div>

        <div class="ts-main-grid">
          <!-- Left Panel: PLAYER 1 -->
          <div class="arcade-panel ts-panel-p1">
            <div class="panel-title panel-title-with-avatar">
              <img src="${adrianFaceUrl}" alt="Adrian" class="panel-avatar-sm pixel-sprite" />
              <span>PLAYER 1 - SELECT</span>
            </div>
            <div class="team-preview-body">
              <div class="team-banner-row">
                <span>P1 • ${p1.name.toUpperCase()}</span>
                <img class="flag-img-sm" src="${p1.flagSvg}" alt="${p1.code}" />
              </div>
              <div class="kit-preview-stage">${renderPixelPlayerSvg(p1)}</div>
              <div class="stats-list">
                ${renderStatRow('SPEED', p1.stats.speed)}
                ${renderStatRow('SHOT', p1.stats.shot)}
                ${renderStatRow('TACKLE', p1.stats.defense)}
                ${renderStatRow('STAMINA', p1.stats.stamina)}
              </div>
            </div>
          </div>

          <!-- Center Panel: 4x4 Flag Grid -->
          <div class="arcade-panel ts-panel-grid">
            <div class="panel-title">SELECT TEAM (${this.pickingFor === 'P1' ? 'PLAYER 1' : 'CPU'})</div>
            <div class="flag-grid-wrap">
              <div class="flag-grid">
                ${pageTeams
                  .map((t) => {
                    const cls =
                      t.code === this.p1Code
                        ? 'selected-p1'
                        : t.code === this.cpuCode
                          ? 'selected-cpu'
                          : '';
                    return `
                      <button class="flag-card ${cls}" data-code="${t.code}" title="${t.name} (Group ${t.group})">
                        <img src="${t.flagSvg}" alt="${t.code}" />
                        <span>${t.name.toUpperCase()}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
              <div class="grid-controls-row">
                <button class="arcade-btn" id="btn-page">${this.page === 0 ? 'GROUPS A–D (1/2)' : 'GROUPS E–H (2/2)'}</button>
                <button class="arcade-btn" id="btn-picker">PICKING: ${this.pickingFor}</button>
                <button class="arcade-btn" id="btn-mode">${this.mode === 'EXHIBITION' ? 'QUICK MATCH' : 'WORLD CUP (32)'}</button>
              </div>
            </div>
          </div>

          <!-- Right Panel: CPU OPPONENT -->
          <div class="arcade-panel ts-panel-cpu">
            <div class="panel-title">CPU OPPONENT</div>
            <div class="team-preview-body">
              <div class="team-banner-row">
                <span>CPU • ${cpu.name.toUpperCase()}</span>
                <img class="flag-img-sm" src="${cpu.flagSvg}" alt="${cpu.code}" />
              </div>
              <div class="kit-preview-stage">${renderPixelPlayerSvg(cpu)}</div>
              <div class="stats-list">
                ${renderStatRow('SPEED', cpu.stats.speed)}
                ${renderStatRow('SHOT', cpu.stats.shot)}
                ${renderStatRow('TACKLE', cpu.stats.defense)}
                ${renderStatRow('STAMINA', cpu.stats.stamina)}
              </div>
            </div>
          </div>
        </div>

        <div class="ts-footer">
          <button class="arcade-btn" id="btn-stadium">STADIUM: ${this.stadium}</button>
          <button class="arcade-btn" id="btn-sky">SKY: ${this.timeOfDay}</button>
          <button class="arcade-btn" id="btn-wx">WX: ${this.weather}</button>
          <button class="arcade-btn" id="btn-time">TIME: ${this.halfMinutes}M</button>
          <button class="arcade-btn" id="btn-diff">${this.difficulty}</button>
          <button class="arcade-btn primary" id="btn-kickoff">[START] KICK OFF!</button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelectorAll<HTMLButtonElement>('.flag-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playMenuBlip(540);
        const code = btn.dataset.code!;
        if (this.pickingFor === 'P1') {
          this.p1Code = code;
          this.pickingFor = 'CPU';
        } else {
          this.cpuCode = code;
          this.pickingFor = 'P1';
        }
        this.render();
      });
    });

    this.root.querySelector('#btn-page')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(480);
      this.page = this.page === 0 ? 1 : 0;
      this.render();
    });

    this.root.querySelector('#btn-picker')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(500);
      this.pickingFor = this.pickingFor === 'P1' ? 'CPU' : 'P1';
      this.render();
    });

    this.root.querySelector('#btn-mode')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(600);
      this.mode = this.mode === 'EXHIBITION' ? 'WORLD_CUP' : 'EXHIBITION';
      this.render();
    });

    this.root.querySelector('#btn-stadium')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(560);
      const order: StadiumId[] = ['AZTECA', 'ARENA', 'CLASSIC', 'SUNSET'];
      this.stadium = order[(order.indexOf(this.stadium) + 1) % order.length];
      this.onPreviewStadium(this.stadium);
      this.render();
    });

    this.root.querySelector('#btn-time')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(440);
      this.halfMinutes = this.halfMinutes === 3 ? 1 : this.halfMinutes + 1;
      this.render();
    });

    this.root.querySelector('#btn-diff')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(460);
      const order: Difficulty[] = ['EASY', 'NORMAL', 'HARD'];
      this.difficulty = order[(order.indexOf(this.difficulty) + 1) % order.length];
      this.render();
    });

    this.root.querySelector('#btn-sky')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(510);
      const order: TimeOfDay[] = ['DAY', 'DUSK', 'NIGHT'];
      this.timeOfDay = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
      this.onPreviewAtmosphere(this.timeOfDay, this.weather);
      this.render();
    });

    this.root.querySelector('#btn-wx')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playMenuBlip(530);
      const order: WeatherType[] = ['CLEAR', 'RAIN', 'SNOW'];
      this.weather = order[(order.indexOf(this.weather) + 1) % order.length];
      this.onPreviewAtmosphere(this.timeOfDay, this.weather);
      this.render();
    });

    this.root.querySelector('#btn-kickoff')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playWhistle(false);
      this.onStartMatch({
        homeTeam: getTeamByCode(this.p1Code),
        awayTeam: getTeamByCode(this.cpuCode),
        halfMinutes: this.halfMinutes,
        difficulty: this.difficulty,
        mode: this.mode,
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        stadium: this.stadium
      });
    });
  }
}
