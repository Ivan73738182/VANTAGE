/**
 * Team identity. The team is baked into each soldier model (armband colour),
 * so this module only decides who is an ally and who is an opponent.
 */
export enum Team {
  WHITE = 'WHITE',
  YELLOW = 'YELLOW',
}

export interface TeamInfo {
  label: string;
  /** CSS colour used in UI. */
  css: string;
  /** Model file for this team's soldier. */
  modelUrl: string;
}

export const TEAMS: Record<Team, TeamInfo> = {
  [Team.WHITE]: {
    label: 'WHITE',
    css: '#f4f5f7',
    modelUrl: 'assets/models/soldier_white_ally.glb',
  },
  [Team.YELLOW]: {
    label: 'YELLOW',
    css: '#f5c518',
    modelUrl: 'assets/models/soldier_yellow_enemy.glb',
  },
};

export class TeamManager {
  constructor(public readonly playerTeam: Team = Team.WHITE) {}

  isAlly(team: Team): boolean {
    return team === this.playerTeam;
  }

  isEnemy(team: Team): boolean {
    return team !== this.playerTeam;
  }

  opponentOf(team: Team): Team {
    return team === Team.WHITE ? Team.YELLOW : Team.WHITE;
  }
}
