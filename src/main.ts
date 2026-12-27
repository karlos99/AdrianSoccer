import './styles/main.css';
import { SoundEngine } from './audio/SoundEngine';
import { MatchManager } from './game/MatchManager';
import { Tournament } from './game/Tournament';
import type { MatchConfig } from './types/game';
import { MatchHUD } from './ui/MatchHUD';
import { TeamSelectUI } from './ui/TeamSelectUI';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const sound = new SoundEngine();

let currentConfig: MatchConfig | null = null;
let tournament: Tournament | null = null;

const matchHud = new MatchHUD(
  uiRoot,
  sound,
  () => {
    matchManager.paused = !matchManager.paused;
    matchHud.showPauseModal(matchManager.paused);
  },
  () => {
    tournament = null;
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
    const scoreLine = `${hName} ${homeScore} — ${awayScore} ${aName}`;

    if (currentConfig.mode === 'WORLD_CUP' && tournament) {
      const wasGroup = tournament.stage === 'GROUP';
      const result = tournament.recordMatchResult(homeScore, awayScore);
      const tableHtml = wasGroup ? tournament.renderStandingsHtml() : '';
      const summary = `${scoreLine}<br/>${result.message}${tableHtml}`;

      if (result.requiresRematch) {
        matchHud.showFullTimeModal('DRAW — REMATCH!', summary, 'PLAY REMATCH', () =>
          startConfiguredMatch(currentConfig!)
        );
        return;
      }

      if (tournament.stage === 'CHAMPION') {
        matchHud.showFullTimeModal('WORLD CHAMPIONS!', summary, 'NEW WORLD CUP', () => {
          tournament = new Tournament(currentConfig!.homeTeam);
          startConfiguredMatch({
            ...currentConfig!,
            awayTeam: tournament.getNextOpponent()
          });
        });
        return;
      }

      if (tournament.stage === 'ELIMINATED') {
        matchHud.showFullTimeModal('KNOCKED OUT', summary, 'NEW WORLD CUP', () => {
          tournament = new Tournament(currentConfig!.homeTeam);
          startConfiguredMatch({
            ...currentConfig!,
            awayTeam: tournament.getNextOpponent()
          });
        });
        return;
      }

      const nextOpp = tournament.getNextOpponent();
      const nextCfg: MatchConfig = {
        ...currentConfig,
        awayTeam: nextOpp
      };
      matchHud.showFullTimeModal(
        wasGroup ? `GROUP ${tournament.playerTeam.group}` : 'ADVANCING!',
        summary,
        `PLAY ${tournament.getStageLabel()}`,
        () => startConfiguredMatch(nextCfg)
      );
      return;
    }

    const title = homeScore > awayScore ? 'VICTORY!' : homeScore < awayScore ? 'FULL TIME' : 'DRAW!';
    matchHud.showFullTimeModal(title, scoreLine, 'PLAY AGAIN', () => startConfiguredMatch(currentConfig!));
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
    if (cfg.mode === 'WORLD_CUP') {
      tournament = new Tournament(cfg.homeTeam);
      startConfiguredMatch({
        ...cfg,
        awayTeam: tournament.getNextOpponent()
      });
    } else {
      tournament = null;
      startConfiguredMatch(cfg);
    }
  },
  (timeOfDay, weather) => matchManager.setAtmosphere(timeOfDay, weather),
  (stadium) => matchManager.setStadiumStyle(stadium)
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
matchManager.setStadiumStyle('AZTECA');
teamSelect.show();

// Register service worker for installable fullscreen PWA support
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration failures in unsupported contexts
    });
  });
}
