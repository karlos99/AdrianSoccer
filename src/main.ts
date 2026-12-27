import './styles/main.css';
import { SoundEngine } from './audio/SoundEngine';
import { TEAMS } from './data/teams';
import { MatchManager } from './game/MatchManager';
import type { MatchConfig, TeamData } from './types/game';
import { MatchHUD } from './ui/MatchHUD';
import { TeamSelectUI } from './ui/TeamSelectUI';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const sound = new SoundEngine();

let currentConfig: MatchConfig | null = null;
let cupRound = 0; // 0 = QF, 1 = SF, 2 = FINAL
let cupOpponents: TeamData[] = [];

const matchHud = new MatchHUD(
  uiRoot,
  sound,
  () => {
    matchManager.paused = !matchManager.paused;
    sound.setCrowdAmbience(matchManager.paused ? 0 : 0.065);
    matchHud.showPauseModal(matchManager.paused);
  },
  () => {
    matchManager.showMenuBackdrop();
    teamSelect.show();
  },
  (mx, mz, passDown, shootDown, sprintDown) => {
    matchManager.setTouchControls(mx, mz, passDown, shootDown, sprintDown);
  },
  () => matchManager.cycleCameraView(),
  (timeOfDay, weather) => matchManager.setAtmosphere(timeOfDay, weather)
);

const matchManager = new MatchManager(
  canvas,
  sound,
  (hudState) => matchHud.update(hudState),
  (homeScore, awayScore) => {
    if (!currentConfig) return;
    const hName = currentConfig.homeTeam.name.toUpperCase();
    const aName = currentConfig.awayTeam.name.toUpperCase();
    const summary = `${hName} ${homeScore} — ${awayScore} ${aName}`;

    if (currentConfig.mode === 'KNOCKOUT_8') {
      const won = homeScore > awayScore;
      if (!won && homeScore === awayScore) {
        // Arcade golden-tiebreaker win on draw or rematch
        matchHud.showFullTimeModal(
          'DRAW — REMATCH!',
          `${summary}<br/>KNOCKOUT TIE REQUIRES A WINNER`,
          'PLAY REMATCH',
          () => startConfiguredMatch(currentConfig!)
        );
        return;
      }
      if (won && cupRound < 2) {
        cupRound += 1;
        const roundNames = ['QUARTER-FINAL', 'SEMI-FINAL', 'WORLD CUP FINAL'];
        const nextConfig: MatchConfig = {
          ...currentConfig,
          awayTeam: cupOpponents[cupRound]
        };
        matchHud.showFullTimeModal(
          'ADVANCING!',
          `${summary}<br/>NEXT: ${roundNames[cupRound]} vs ${nextConfig.awayTeam.name.toUpperCase()}`,
          `PLAY ${roundNames[cupRound]}`,
          () => startConfiguredMatch(nextConfig)
        );
        return;
      }
      if (won && cupRound === 2) {
        matchHud.showFullTimeModal(
          'WORLD CHAMPIONS!',
          `${summary}<br/>${hName} LIFTS THE TROPHY!`,
          'NEW TOURNAMENT',
          () => {
            cupRound = 0;
            startConfiguredMatch(currentConfig!);
          }
        );
        return;
      }
      matchHud.showFullTimeModal(
        'KNOCKED OUT',
        `${summary}<br/>BETTER LUCK NEXT CUP!`,
        'RETRY MATCH',
        () => startConfiguredMatch(currentConfig!)
      );
      return;
    }

    const title = homeScore > awayScore ? 'VICTORY!' : homeScore < awayScore ? 'FULL TIME' : 'DRAW!';
    matchHud.showFullTimeModal(title, summary, 'PLAY AGAIN', () => startConfiguredMatch(currentConfig!));
  }
);

function startConfiguredMatch(cfg: MatchConfig): void {
  currentConfig = cfg;
  matchHud.mount(cfg);
  matchManager.startMatch(cfg);
}

const teamSelect = new TeamSelectUI(
  uiRoot,
  sound,
  (cfg) => {
    if (cfg.mode === 'KNOCKOUT_8') {
      cupRound = 0;
      const pool = TEAMS.filter((t) => t.code !== cfg.homeTeam.code).sort(() => Math.random() - 0.5);
      cupOpponents = [cfg.awayTeam, pool[0], pool[1]];
    }
    startConfiguredMatch(cfg);
  },
  (timeOfDay, weather) => matchManager.setAtmosphere(timeOfDay, weather)
);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && currentConfig) {
    matchManager.paused = !matchManager.paused;
    matchHud.showPauseModal(matchManager.paused);
  } else if (e.code === 'KeyV' && currentConfig) {
    matchHud.updateCameraLabel(matchManager.cycleCameraView());
  }
});

matchManager.showMenuBackdrop();
teamSelect.show();
