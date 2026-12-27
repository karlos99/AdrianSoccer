import { getTeamByCode, TEAMS } from '../data/teams';
import type { TeamData } from '../types/game';

export interface GroupStanding {
  code: string;
  name: string;
  flagSvg: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
}

export type CupStage = 'GROUP' | 'R16' | 'QF' | 'SF' | 'FINAL' | 'CHAMPION' | 'ELIMINATED';

export class Tournament {
  public readonly playerTeam: TeamData;
  public readonly groupTeams: TeamData[];
  public standings: GroupStanding[] = [];
  public stage: CupStage = 'GROUP';
  public groupRound = 0; // 0, 1, 2 (3 matches)
  private groupOpponents: TeamData[] = [];
  private knockoutOpponents: TeamData[] = [];
  private koIndex = 0; // 0=R16, 1=QF, 2=SF, 3=FINAL

  public constructor(playerTeam: TeamData) {
    this.playerTeam = playerTeam;
    this.groupTeams = TEAMS.filter((t) => t.group === playerTeam.group);
    this.groupOpponents = this.groupTeams.filter((t) => t.code !== playerTeam.code);

    this.standings = this.groupTeams.map((t) => ({
      code: t.code,
      name: t.name,
      flagSvg: t.flagSvg,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      pts: 0
    }));

    // Seed 4 authentic-style knockout opponents from other groups
    const others = TEAMS.filter((t) => t.group !== playerTeam.group);
    const shuffled = [...others].sort(() => Math.random() - 0.5);
    this.knockoutOpponents = shuffled.slice(0, 4);
  }

  public getStageLabel(): string {
    switch (this.stage) {
      case 'GROUP':
        return `GROUP ${this.playerTeam.group} • MATCH ${Math.min(3, this.groupRound + 1)}/3`;
      case 'R16':
        return 'ROUND OF 16';
      case 'QF':
        return 'QUARTER-FINAL';
      case 'SF':
        return 'SEMI-FINAL';
      case 'FINAL':
        return 'WORLD CUP FINAL';
      case 'CHAMPION':
        return 'WORLD CHAMPIONS!';
      case 'ELIMINATED':
        return 'KNOCKED OUT';
    }
  }

  public getNextOpponent(): TeamData {
    if (this.stage === 'GROUP') {
      return this.groupOpponents[Math.min(this.groupRound, this.groupOpponents.length - 1)];
    }
    return this.knockoutOpponents[Math.min(this.koIndex, this.knockoutOpponents.length - 1)];
  }

  private addResult(codeA: string, codeB: string, scoreA: number, scoreB: number): void {
    const a = this.standings.find((s) => s.code === codeA);
    const b = this.standings.find((s) => s.code === codeB);
    if (!a || !b) return;
    a.played += 1;
    b.played += 1;
    a.gf += scoreA;
    a.ga += scoreB;
    b.gf += scoreB;
    b.ga += scoreA;
    if (scoreA > scoreB) {
      a.won += 1;
      b.lost += 1;
      a.pts += 3;
    } else if (scoreB > scoreA) {
      b.won += 1;
      a.lost += 1;
      b.pts += 3;
    } else {
      a.drawn += 1;
      b.drawn += 1;
      a.pts += 1;
      b.pts += 1;
    }
  }

  public getSortedStandings(): GroupStanding[] {
    return [...this.standings].sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      const gdA = a.gf - a.ga;
      const gdB = b.gf - b.ga;
      if (gdB !== gdA) return gdB - gdA;
      return b.gf - a.gf;
    });
  }

  private simulateScore(teamA: TeamData, teamB: TeamData): [number, number] {
    const strA = teamA.stats.speed + teamA.stats.shot + teamA.stats.defense + teamA.stats.stamina;
    const strB = teamB.stats.speed + teamB.stats.shot + teamB.stats.defense + teamB.stats.stamina;
    const bias = (strA - strB) * 0.15;
    const gA = Math.max(0, Math.round(Math.random() * 3.1 + bias));
    const gB = Math.max(0, Math.round(Math.random() * 2.8 - bias));
    return [gA, gB];
  }

  public recordMatchResult(homeScore: number, awayScore: number): {
    requiresRematch: boolean;
    message: string;
  } {
    const opp = this.getNextOpponent();

    if (this.stage === 'GROUP') {
      this.addResult(this.playerTeam.code, opp.code, homeScore, awayScore);

      // Simulate the other match in this group for this round
      const others = this.groupOpponents.filter((t) => t.code !== opp.code);
      if (others.length === 2) {
        const [s1, s2] = this.simulateScore(others[0], others[1]);
        this.addResult(others[0].code, others[1].code, s1, s2);
      }

      this.groupRound += 1;
      if (this.groupRound < 3) {
        const nextOpp = this.getNextOpponent();
        return {
          requiresRematch: false,
          message: `NEXT: GROUP ${this.playerTeam.group} vs ${nextOpp.name.toUpperCase()}`
        };
      }

      // Group stage finished: check if player finished Top 2
      const sorted = this.getSortedStandings();
      const rank = sorted.findIndex((s) => s.code === this.playerTeam.code);
      if (rank <= 1) {
        this.stage = 'R16';
        this.koIndex = 0;
        const nextOpp = this.getNextOpponent();
        return {
          requiresRematch: false,
          message: `ADVANCED #${rank + 1}! ROUND OF 16 vs ${nextOpp.name.toUpperCase()}`
        };
      } else {
        this.stage = 'ELIMINATED';
        return {
          requiresRematch: false,
          message: `FINISHED #${rank + 1} IN GROUP ${this.playerTeam.group}`
        };
      }
    }

    // Knockout stage
    if (homeScore === awayScore) {
      return {
        requiresRematch: true,
        message: 'DRAW — KNOCKOUT MATCH REQUIRES A WINNER!'
      };
    }

    if (homeScore < awayScore) {
      this.stage = 'ELIMINATED';
      return {
        requiresRematch: false,
        message: `ELIMINATED IN ${this.getStageLabel()}`
      };
    }

    // Advance!
    const nextStages: CupStage[] = ['R16', 'QF', 'SF', 'FINAL', 'CHAMPION'];
    const currentIdx = nextStages.indexOf(this.stage);
    this.stage = nextStages[currentIdx + 1] ?? 'CHAMPION';
    this.koIndex += 1;
    if (this.stage === 'CHAMPION') {
      return {
        requiresRematch: false,
        message: `${this.playerTeam.name.toUpperCase()} WINS THE WORLD CUP!`
      };
    }
    const nextOpp = this.getNextOpponent();
    return {
      requiresRematch: false,
      message: `NEXT: ${this.getStageLabel()} vs ${nextOpp.name.toUpperCase()}`
    };
  }

  public renderStandingsHtml(): string {
    const rows = this.getSortedStandings();
    return `
      <table class="cup-table">
        <thead>
          <tr><th>TEAM</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PTS</th></tr>
        </thead>
        <tbody>
          ${rows
            .map((r, i) => {
              const isMe = r.code === this.playerTeam.code;
              const qClass = i < 2 ? 'cup-qual' : '';
              const gd = r.gf - r.ga;
              const teamName = getTeamByCode(r.code).code;
              return `<tr class="${isMe ? 'cup-me' : ''} ${qClass}">
                <td><img class="flag-img-xs" src="${r.flagSvg}" alt="${teamName}"/> ${teamName}</td>
                <td>${r.played}</td>
                <td>${r.won}</td>
                <td>${r.drawn}</td>
                <td>${r.lost}</td>
                <td>${gd >= 0 ? `+${gd}` : gd}</td>
                <td><strong>${r.pts}</strong></td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }
}
