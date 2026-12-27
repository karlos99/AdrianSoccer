export type TeamCode = string;

export interface KitColors {
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  striped?: boolean;
  skinTone: string;
  hairColor: string;
}

export interface TeamStats {
  speed: number;   // 1-5
  shot: number;    // 1-5
  defense: number; // 1-5 (displayed as TACKLE / DEFENSE)
  stamina: number; // 1-5
}

export interface TeamData {
  code: TeamCode;
  name: string;
  group: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
  kit: KitColors;
  stats: TeamStats;
  roster: [string, string, string, string, string]; // GK + 4 outfield
  flagSvg: string;
}

export type Difficulty = 'EASY' | 'NORMAL' | 'HARD';
export type MatchMode = 'EXHIBITION' | 'WORLD_CUP';
export type TimeOfDay = 'DAY' | 'DUSK' | 'NIGHT';
export type WeatherType = 'CLEAR' | 'RAIN' | 'SNOW';
export type CameraView = 'BROADCAST' | 'CLOSE' | 'HIGH' | 'ENDLINE';
export type StadiumId = 'AZTECA' | 'ARENA' | 'CLASSIC' | 'SUNSET';

export interface MatchConfig {
  homeTeam: TeamData;
  awayTeam: TeamData;
  halfMinutes: number; // 1, 2, or 3
  difficulty: Difficulty;
  mode: MatchMode;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  stadium: StadiumId;
}

export type AIState = 'CHASE_BALL' | 'SUPPORT_RUN' | 'GOALKEEPER' | 'STUNNED' | 'CELEBRATE';
export type AnimPose = 'IDLE' | 'SPRINT' | 'KICK' | 'SLIDE_TACKLE' | 'GOALIE_DIVE' | 'CELEBRATE';
export type MatchPhase = 'PRE_KICKOFF' | 'FIRST_HALF' | 'HALFTIME' | 'SECOND_HALF' | 'GOAL_CELEBRATION' | 'FULLTIME';

export interface PlayerHudInfo {
  name: string;
  number: number;
  teamSide: 'home' | 'away';
  screenX: number;
  screenY: number;
  shotCharge: number; // 0..1
  stamina: number;    // 0..1
  hasBall: boolean;
  visible: boolean;
}

export interface RadarDot {
  x: number; // normalized -1..1 pitch X
  z: number; // normalized -1..1 pitch Z
  kind: 'home' | 'away' | 'active' | 'ball';
}

export interface MatchHudState {
  phase: MatchPhase;
  half: 1 | 2;
  clockDisplay: string;
  homeScore: number;
  awayScore: number;
  activePlayer: PlayerHudInfo;
  radarDots: RadarDot[];
  goalBannerText: string | null;
}
