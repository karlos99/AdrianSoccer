import type { TeamData } from '../types/game';

interface RawTeam {
  code: string;
  name: string;
  group: TeamData['group'];
  kit: TeamData['kit'];
  stats: TeamData['stats'];
  roster: [string, string, string, string, string];
  flagSpec:
    | { type: 'h3'; c1: string; c2: string; c3: string; emblem?: string }
    | { type: 'v3'; c1: string; c2: string; c3: string; emblem?: string }
    | { type: 'h2'; c1: string; c2: string; emblem?: string }
    | { type: 'solid'; bg: string; fg: string; emblem: 'circle' | 'cross' | 'star' | 'crescent' | 'diag' | 'brazil' | 'usa' | 'korea' | 'swiss' | 'canada' | 'saudi' | 'japan' | 'qatar' | 'england' | 'wales' | 'morocco' | 'tunisia' | 'uruguay' | 'portugal' | 'spain' | 'ecuador' | 'serbia' | 'croatia' | 'senegal' | 'cameroon' | 'ghana' | 'australia' | 'denmark' | 'iran' };
}

function makeFlagSvg(raw: RawTeam): string {
  const s = raw.flagSpec;
  let body = '';
  if (s.type === 'h3') {
    body = `<rect width="24" height="5.34" y="0" fill="${s.c1}"/><rect width="24" height="5.34" y="5.33" fill="${s.c2}"/><rect width="24" height="5.34" y="10.66" fill="${s.c3}"/>`;
    if (s.emblem) {
      body += `<circle cx="12" cy="8" r="2.1" fill="${s.emblem}"/>`;
    }
  } else if (s.type === 'v3') {
    body = `<rect width="8" height="16" x="0" fill="${s.c1}"/><rect width="8" height="16" x="8" fill="${s.c2}"/><rect width="8" height="16" x="16" fill="${s.c3}"/>`;
    if (s.emblem) {
      body += `<circle cx="12" cy="8" r="2.1" fill="${s.emblem}"/>`;
    }
  } else if (s.type === 'h2') {
    body = `<rect width="24" height="8" y="0" fill="${s.c1}"/><rect width="24" height="8" y="8" fill="${s.c2}"/>`;
  } else {
    switch (s.emblem) {
      case 'brazil':
        body = `<rect width="24" height="16" fill="#009B3A"/><polygon points="12,2 22,8 12,14 2,8" fill="#FEDF00"/><circle cx="12" cy="8" r="3.4" fill="#002776"/><path d="M9,7.6 Q12,6.5 15,8.4" stroke="#FFF" stroke-width="0.9" fill="none"/>`;
        break;
      case 'usa':
        body = `<rect width="24" height="16" fill="#FFF"/>` +
          [0, 2, 4, 6, 8, 10, 12, 14].map((y, i) => i % 2 === 0 ? `<rect width="24" height="2" y="${y}" fill="#B22234"/>` : '').join('') +
          `<rect width="11" height="8" fill="#3C3B6E"/><circle cx="3" cy="2.5" r="0.7" fill="#FFF"/><circle cx="6" cy="2.5" r="0.7" fill="#FFF"/><circle cx="9" cy="2.5" r="0.7" fill="#FFF"/><circle cx="4.5" cy="5.2" r="0.7" fill="#FFF"/><circle cx="7.5" cy="5.2" r="0.7" fill="#FFF"/>`;
        break;
      case 'england':
        body = `<rect width="24" height="16" fill="#FFF"/><rect x="10" width="4" height="16" fill="#CE1124"/><rect y="6" width="24" height="4" fill="#CE1124"/>`;
        break;
      case 'denmark':
        body = `<rect width="24" height="16" fill="#C60C30"/><rect x="7" width="3" height="16" fill="#FFF"/><rect y="6.5" width="24" height="3" fill="#FFF"/>`;
        break;
      case 'swiss':
        body = `<rect width="24" height="16" fill="#D52B1E"/><rect x="10" y="3" width="4" height="10" fill="#FFF"/><rect x="7" y="6" width="10" height="4" fill="#FFF"/>`;
        break;
      case 'japan':
        body = `<rect width="24" height="16" fill="#FFF"/><circle cx="12" cy="8" r="4.5" fill="#BC002D"/>`;
        break;
      case 'korea':
        body = `<rect width="24" height="16" fill="#FFF"/><circle cx="12" cy="8" r="4" fill="#CD2E3A"/><path d="M8,8 A4,4 0 0,0 16,8 A2,2 0 0,1 12,8 A2,2 0 0,0 8,8 Z" fill="#0047A0"/><rect x="3" y="2.5" width="3" height="1.1" fill="#111"/><rect x="18" y="2.5" width="3" height="1.1" fill="#111"/><rect x="3" y="12.4" width="3" height="1.1" fill="#111"/><rect x="18" y="12.4" width="3" height="1.1" fill="#111"/>`;
        break;
      case 'morocco':
        body = `<rect width="24" height="16" fill="#C1272D"/><polygon points="12,3.5 13.4,7.5 17.5,7.5 14.2,9.8 15.4,13.6 12,11.2 8.6,13.6 9.8,9.8 6.5,7.5 10.6,7.5" fill="none" stroke="#006233" stroke-width="1.2"/>`;
        break;
      case 'tunisia':
        body = `<rect width="24" height="16" fill="#E70013"/><circle cx="12" cy="8" r="4.5" fill="#FFF"/><circle cx="12.7" cy="8" r="3.2" fill="#E70013"/><circle cx="13.5" cy="8" r="2.5" fill="#FFF"/><polygon points="13.8,6.3 14.4,7.6 15.8,7.6 14.7,8.4 15.1,9.7 13.8,8.9 12.5,9.7 12.9,8.4 11.8,7.6 13.2,7.6" fill="#E70013"/>`;
        break;
      case 'portugal':
        body = `<rect width="9" height="16" fill="#006600"/><rect x="9" width="15" height="16" fill="#FF0000"/><circle cx="9" cy="8" r="3.5" fill="#FF0" stroke="#003399" stroke-width="0.9"/>`;
        break;
      case 'spain':
        body = `<rect width="24" height="4" y="0" fill="#AA151B"/><rect width="24" height="8" y="4" fill="#F1BF00"/><rect width="24" height="4" y="12" fill="#AA151B"/><rect x="6" y="5.5" width="3" height="5" fill="#AA151B"/>`;
        break;
      case 'uruguay':
        body = `<rect width="24" height="16" fill="#FFF"/><rect y="2" width="24" height="2" fill="#0038A8"/><rect y="6" width="24" height="2" fill="#0038A8"/><rect y="10" width="24" height="2" fill="#0038A8"/><rect y="14" width="24" height="2" fill="#0038A8"/><rect width="9" height="8" fill="#FFF"/><circle cx="4.5" cy="4" r="2.3" fill="#FCD116"/>`;
        break;
      case 'canada':
        body = `<rect width="6" height="16" fill="#D80621"/><rect x="6" width="12" height="16" fill="#FFF"/><rect x="18" width="6" height="16" fill="#D80621"/><polygon points="12,3.5 13.5,7 16,6.5 14,9 15,11 12,10.2 9,11 10,9 8,6.5 10.5,7" fill="#D80621"/>`;
        break;
      case 'qatar':
        body = `<rect width="24" height="16" fill="#8A1538"/><polygon points="0,0 8,0 10,1.6 8,3.2 10,4.8 8,6.4 10,8 8,9.6 10,11.2 8,12.8 10,14.4 8,16 0,16" fill="#FFF"/>`;
        break;
      case 'saudi':
        body = `<rect width="24" height="16" fill="#006C35"/><rect x="6" y="6" width="12" height="2" fill="#FFF"/><rect x="7" y="10" width="10" height="1.2" fill="#FFF"/>`;
        break;
      case 'wales':
        body = `<rect width="24" height="8" fill="#FFF"/><rect y="8" width="24" height="8" fill="#00AB39"/><ellipse cx="12" cy="8.5" rx="5" ry="3.2" fill="#D30731"/>`;
        break;
      case 'australia':
        body = `<rect width="24" height="16" fill="#012169"/><rect width="10" height="7" fill="#012169"/><line x1="0" y1="0" x2="10" y2="7" stroke="#FFF" stroke-width="1.5"/><line x1="10" y1="0" x2="0" y2="7" stroke="#FFF" stroke-width="1.5"/><rect x="4" width="2" height="7" fill="#E4002B"/><rect y="2.5" width="10" height="2" fill="#E4002B"/><circle cx="17" cy="4.5" r="1.1" fill="#FFF"/><circle cx="20" cy="7.5" r="1.1" fill="#FFF"/><circle cx="17" cy="11.5" r="1.3" fill="#FFF"/>`;
        break;
      case 'ecuador':
        body = `<rect width="24" height="8" fill="#FFD100"/><rect y="8" width="24" height="4" fill="#0033A0"/><rect y="12" width="24" height="4" fill="#EF3340"/><circle cx="12" cy="8.5" r="2" fill="#8B5A2B"/>`;
        break;
      case 'senegal':
        body = `<rect width="8" height="16" fill="#00853F"/><rect x="8" width="8" height="16" fill="#FDEF42"/><rect x="16" width="8" height="16" fill="#E31B23"/><polygon points="12,5.5 12.8,7.6 15,7.6 13.2,8.9 13.9,11 12,9.7 10.1,11 10.8,8.9 9,7.6 11.2,7.6" fill="#00853F"/>`;
        break;
      case 'cameroon':
        body = `<rect width="8" height="16" fill="#007A5E"/><rect x="8" width="8" height="16" fill="#CE1126"/><rect x="16" width="8" height="16" fill="#FCD116"/><polygon points="12,5.5 12.8,7.6 15,7.6 13.2,8.9 13.9,11 12,9.7 10.1,11 10.8,8.9 9,7.6 11.2,7.6" fill="#FCD116"/>`;
        break;
      case 'ghana':
        body = `<rect width="24" height="5.34" fill="#CE1126"/><rect y="5.33" width="24" height="5.34" fill="#FCD116"/><rect y="10.66" width="24" height="5.34" fill="#006B3F"/><polygon points="12,5.7 12.7,7.5 14.6,7.5 13.1,8.6 13.6,10.4 12,9.3 10.4,10.4 10.9,8.6 9.4,7.5 11.3,7.5" fill="#111"/>`;
        break;
      case 'croatia':
        body = `<rect width="24" height="5.34" fill="#FF0000"/><rect y="5.33" width="24" height="5.34" fill="#FFF"/><rect y="10.66" width="24" height="5.34" fill="#171796"/><rect x="9.5" y="4.5" width="5" height="6.5" fill="#FF0000"/><rect x="11" y="6" width="2" height="2" fill="#FFF"/>`;
        break;
      case 'serbia':
        body = `<rect width="24" height="5.34" fill="#C6363C"/><rect y="5.33" width="24" height="5.34" fill="#0C4076"/><rect y="10.66" width="24" height="5.34" fill="#FFF"/><rect x="6.5" y="4.5" width="3.5" height="6.5" fill="#F5C71A"/>`;
        break;
      case 'iran':
        body = `<rect width="24" height="5.34" fill="#239F40"/><rect y="5.33" width="24" height="5.34" fill="#FFF"/><rect y="10.66" width="24" height="5.34" fill="#DA0000"/><circle cx="12" cy="8" r="1.8" fill="#DA0000"/>`;
        break;
      default:
        body = `<rect width="24" height="16" fill="${s.bg}"/><circle cx="12" cy="8" r="4" fill="${s.fg}"/>`;
        break;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 16" shape-rendering="crispEdges">${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const RAW_TEAMS: RawTeam[] = [
  // GROUP A
  {
    code: 'QAT', name: 'Qatar', group: 'A',
    kit: { primary: '#8A1538', secondary: '#FFFFFF', shorts: '#8A1538', socks: '#8A1538', skinTone: '#C68642', hairColor: '#1A1A1A' },
    stats: { speed: 3, shot: 3, defense: 3, stamina: 4 },
    roster: ['AL-SHEEB', 'HASSAN', 'AL-HAYDOS', 'ALI', 'AFIF'],
    flagSpec: { type: 'solid', bg: '#8A1538', fg: '#FFF', emblem: 'qatar' }
  },
  {
    code: 'ECU', name: 'Ecuador', group: 'A',
    kit: { primary: '#FFD100', secondary: '#0033A0', shorts: '#0033A0', socks: '#EF3340', skinTone: '#A5694F', hairColor: '#151515' },
    stats: { speed: 4, shot: 3, defense: 4, stamina: 5 },
    roster: ['GALINDEZ', 'HINCAPIE', 'CAICEDO', 'PLATA', 'VALENCIA'],
    flagSpec: { type: 'solid', bg: '#FFD100', fg: '#0033A0', emblem: 'ecuador' }
  },
  {
    code: 'SEN', name: 'Senegal', group: 'A',
    kit: { primary: '#FFFFFF', secondary: '#00853F', shorts: '#FFFFFF', socks: '#FFFFFF', skinTone: '#5C3824', hairColor: '#111111' },
    stats: { speed: 5, shot: 3, defense: 4, stamina: 5 },
    roster: ['MENDY', 'KOULIBALY', 'GUEYE', 'SARR', 'DIA'],
    flagSpec: { type: 'solid', bg: '#00853F', fg: '#FDEF42', emblem: 'senegal' }
  },
  {
    code: 'NED', name: 'Netherlands', group: 'A',
    kit: { primary: '#F36C21', secondary: '#111111', shorts: '#F36C21', socks: '#F36C21', skinTone: '#F1C27D', hairColor: '#5A3825' },
    stats: { speed: 4, shot: 4, defense: 5, stamina: 4 },
    roster: ['NOPPERT', 'VAN DIJK', 'DE JONG', 'GAKPO', 'DEPAY'],
    flagSpec: { type: 'h3', c1: '#AE1C28', c2: '#FFFFFF', c3: '#21468B' }
  },

  // GROUP B
  {
    code: 'ENG', name: 'England', group: 'B',
    kit: { primary: '#FFFFFF', secondary: '#00247D', shorts: '#00247D', socks: '#FFFFFF', skinTone: '#F1C27D', hairColor: '#6B4423' },
    stats: { speed: 4, shot: 5, defense: 4, stamina: 4 },
    roster: ['PICKFORD', 'STONES', 'BELLINGHAM', 'SAKA', 'KANE'],
    flagSpec: { type: 'solid', bg: '#FFF', fg: '#CE1124', emblem: 'england' }
  },
  {
    code: 'IRN', name: 'Iran', group: 'B',
    kit: { primary: '#FFFFFF', secondary: '#DA0000', shorts: '#FFFFFF', socks: '#FFFFFF', skinTone: '#D2996C', hairColor: '#1A1A1A' },
    stats: { speed: 3, shot: 3, defense: 4, stamina: 4 },
    roster: ['BEIRANVAND', 'HOSSEINI', 'EZATOLAHI', 'JAHANBAKHSH', 'TAREMI'],
    flagSpec: { type: 'solid', bg: '#239F40', fg: '#DA0000', emblem: 'iran' }
  },
  {
    code: 'USA', name: 'United States', group: 'B',
    kit: { primary: '#FFFFFF', secondary: '#002868', shorts: '#002868', socks: '#FFFFFF', skinTone: '#8D5524', hairColor: '#1A1A1A' },
    stats: { speed: 5, shot: 3, defense: 4, stamina: 5 },
    roster: ['TURNER', 'ROBINSON', 'ADAMS', 'MCKENNIE', 'PULISIC'],
    flagSpec: { type: 'solid', bg: '#3C3B6E', fg: '#FFF', emblem: 'usa' }
  },
  {
    code: 'WAL', name: 'Wales', group: 'B',
    kit: { primary: '#D30731', secondary: '#FFFFFF', shorts: '#D30731', socks: '#D30731', skinTone: '#F1C27D', hairColor: '#4A2C1D' },
    stats: { speed: 3, shot: 4, defense: 3, stamina: 4 },
    roster: ['HENNESSEY', 'RODON', 'RAMSEY', 'JAMES', 'BALE'],
    flagSpec: { type: 'solid', bg: '#FFF', fg: '#D30731', emblem: 'wales' }
  },

  // GROUP C
  {
    code: 'ARG', name: 'Argentina', group: 'C',
    kit: { primary: '#74ACDF', secondary: '#FFFFFF', shorts: '#1A1A1A', socks: '#FFFFFF', striped: true, skinTone: '#E0AC69', hairColor: '#2B1B17' },
    stats: { speed: 4, shot: 5, defense: 4, stamina: 4 },
    roster: ['MARTINEZ', 'ROMERO', 'DE PAUL', 'ALVAREZ', 'MESSI'],
    flagSpec: { type: 'h3', c1: '#74ACDF', c2: '#FFFFFF', c3: '#74ACDF', emblem: '#F6B40E' }
  },
  {
    code: 'KSA', name: 'Saudi Arabia', group: 'C',
    kit: { primary: '#006C35', secondary: '#FFFFFF', shorts: '#006C35', socks: '#006C35', skinTone: '#C68642', hairColor: '#111111' },
    stats: { speed: 4, shot: 3, defense: 3, stamina: 5 },
    roster: ['AL-OWAIS', 'AL-BULAYHI', 'KANNO', 'AL-DAWSARI', 'AL-SHEHRI'],
    flagSpec: { type: 'solid', bg: '#006C35', fg: '#FFF', emblem: 'saudi' }
  },
  {
    code: 'MEX', name: 'Mexico', group: 'C',
    kit: { primary: '#006847', secondary: '#CE1126', shorts: '#FFFFFF', socks: '#CE1126', skinTone: '#D2996C', hairColor: '#181818' },
    stats: { speed: 4, shot: 4, defense: 4, stamina: 5 },
    roster: ['OCHOA', 'MONTES', 'ALVAREZ', 'LOZANO', 'HERNANDEZ'],
    flagSpec: { type: 'v3', c1: '#006847', c2: '#FFFFFF', c3: '#CE1126', emblem: '#7A5230' }
  },
  {
    code: 'POL', name: 'Poland', group: 'C',
    kit: { primary: '#FFFFFF', secondary: '#DC143C', shorts: '#DC143C', socks: '#FFFFFF', skinTone: '#F1C27D', hairColor: '#4A3728' },
    stats: { speed: 3, shot: 5, defense: 4, stamina: 3 },
    roster: ['SZCZESNY', 'GLIK', 'ZIELINSKI', 'CASH', 'LEWANDOWSKI'],
    flagSpec: { type: 'h2', c1: '#FFFFFF', c2: '#DC143C' }
  },

  // GROUP D
  {
    code: 'FRA', name: 'France', group: 'D',
    kit: { primary: '#002395', secondary: '#FFD700', shorts: '#002395', socks: '#ED2939', skinTone: '#8D5524', hairColor: '#111111' },
    stats: { speed: 5, shot: 5, defense: 4, stamina: 4 },
    roster: ['LLORIS', 'UPAMECANO', 'GRIEZMANN', 'DEMBELE', 'MBAPPE'],
    flagSpec: { type: 'v3', c1: '#002395', c2: '#FFFFFF', c3: '#ED2939' }
  },
  {
    code: 'AUS', name: 'Australia', group: 'D',
    kit: { primary: '#FFCD00', secondary: '#00843D', shorts: '#00843D', socks: '#FFFFFF', skinTone: '#F1C27D', hairColor: '#5C3A21' },
    stats: { speed: 4, shot: 3, defense: 4, stamina: 5 },
    roster: ['RYAN', 'SOUTTAR', 'MOOY', 'LECKIE', 'DUKE'],
    flagSpec: { type: 'solid', bg: '#012169', fg: '#FFF', emblem: 'australia' }
  },
  {
    code: 'DEN', name: 'Denmark', group: 'D',
    kit: { primary: '#C60C30', secondary: '#FFFFFF', shorts: '#C60C30', socks: '#C60C30', skinTone: '#F1C27D', hairColor: '#C8A165' },
    stats: { speed: 4, shot: 4, defense: 4, stamina: 4 },
    roster: ['SCHMEICHEL', 'CHRISTENSEN', 'HOJBJERG', 'ERIKSEN', 'DOLBERG'],
    flagSpec: { type: 'solid', bg: '#C60C30', fg: '#FFF', emblem: 'denmark' }
  },
  {
    code: 'TUN', name: 'Tunisia', group: 'D',
    kit: { primary: '#E70013', secondary: '#FFFFFF', shorts: '#E70013', socks: '#E70013', skinTone: '#C68642', hairColor: '#151515' },
    stats: { speed: 4, shot: 3, defense: 4, stamina: 4 },
    roster: ['DAHMEN', 'TALBI', 'SKHIRI', 'MSAKNI', 'KHAZRI'],
    flagSpec: { type: 'solid', bg: '#E70013', fg: '#FFF', emblem: 'tunisia' }
  },

  // GROUP E
  {
    code: 'ESP', name: 'Spain', group: 'E',
    kit: { primary: '#AA151B', secondary: '#F1BF00', shorts: '#003399', socks: '#003399', skinTone: '#E0AC69', hairColor: '#241812' },
    stats: { speed: 4, shot: 4, defense: 4, stamina: 5 },
    roster: ['SIMON', 'LAPORTE', 'PEDRI', 'GAVI', 'MORATA'],
    flagSpec: { type: 'solid', bg: '#AA151B', fg: '#F1BF00', emblem: 'spain' }
  },
  {
    code: 'CRC', name: 'Costa Rica', group: 'E',
    kit: { primary: '#CE1126', secondary: '#002B7F', shorts: '#002B7F', socks: '#FFFFFF', skinTone: '#C68642', hairColor: '#181818' },
    stats: { speed: 3, shot: 3, defense: 4, stamina: 4 },
    roster: ['NAVAS', 'DUARTE', 'BORGES', 'RUIZ', 'CAMPBELL'],
    flagSpec: { type: 'h3', c1: '#002B7F', c2: '#CE1126', c3: '#002B7F' }
  },
  {
    code: 'GER', name: 'Germany', group: 'E',
    kit: { primary: '#FFFFFF', secondary: '#111111', shorts: '#111111', socks: '#FFFFFF', skinTone: '#F1C27D', hairColor: '#B88A44' },
    stats: { speed: 4, shot: 5, defense: 4, stamina: 4 },
    roster: ['NEUER', 'RUDIGER', 'KIMMICH', 'MUSIALA', 'HAVERTZ'],
    flagSpec: { type: 'h3', c1: '#111111', c2: '#DD0000', c3: '#FFCE00' }
  },
  {
    code: 'JPN', name: 'Japan', group: 'E',
    kit: { primary: '#002B7F', secondary: '#FFFFFF', shorts: '#FFFFFF', socks: '#002B7F', skinTone: '#E8BE94', hairColor: '#121212' },
    stats: { speed: 5, shot: 4, defense: 3, stamina: 5 },
    roster: ['GONDA', 'YOSHIDA', 'ENDO', 'KUBO', 'MITOMA'],
    flagSpec: { type: 'solid', bg: '#FFFFFF', fg: '#BC002D', emblem: 'japan' }
  },

  // GROUP F
  {
    code: 'BEL', name: 'Belgium', group: 'F',
    kit: { primary: '#C8102E', secondary: '#FFD100', shorts: '#111111', socks: '#C8102E', skinTone: '#F1C27D', hairColor: '#6B4423' },
    stats: { speed: 4, shot: 5, defense: 3, stamina: 4 },
    roster: ['COURTOIS', 'ALDERWEIRELD', 'DE BRUYNE', 'TROSSARD', 'LUKAKU'],
    flagSpec: { type: 'v3', c1: '#111111', c2: '#FDDA24', c3: '#EF3340' }
  },
  {
    code: 'CAN', name: 'Canada', group: 'F',
    kit: { primary: '#D80621', secondary: '#FFFFFF', shorts: '#D80621', socks: '#D80621', skinTone: '#8D5524', hairColor: '#151515' },
    stats: { speed: 5, shot: 3, defense: 3, stamina: 5 },
    roster: ['BORJAN', 'JOHNSTON', 'EUSTAQUIO', 'DAVIES', 'DAVID'],
    flagSpec: { type: 'solid', bg: '#D80621', fg: '#FFF', emblem: 'canada' }
  },
  {
    code: 'MAR', name: 'Morocco', group: 'F',
    kit: { primary: '#C1272D', secondary: '#006233', shorts: '#006233', socks: '#C1272D', skinTone: '#C68642', hairColor: '#181818' },
    stats: { speed: 5, shot: 4, defense: 5, stamina: 5 },
    roster: ['BOUNOU', 'HAKIMI', 'AMRABAT', 'ZIYECH', 'EN-NESYRI'],
    flagSpec: { type: 'solid', bg: '#C1272D', fg: '#006233', emblem: 'morocco' }
  },
  {
    code: 'CRO', name: 'Croatia', group: 'F',
    kit: { primary: '#FFFFFF', secondary: '#FF0000', shorts: '#FFFFFF', socks: '#171796', striped: true, skinTone: '#F1C27D', hairColor: '#5C3A21' },
    stats: { speed: 4, shot: 4, defense: 5, stamina: 5 },
    roster: ['LIVAKOVIC', 'GVARDIOL', 'MODRIC', 'KOVACIC', 'PERISIC'],
    flagSpec: { type: 'solid', bg: '#FFF', fg: '#FF0000', emblem: 'croatia' }
  },

  // GROUP G
  {
    code: 'BRA', name: 'Brazil', group: 'G',
    kit: { primary: '#F7D117', secondary: '#009B3A', shorts: '#002776', socks: '#FFFFFF', skinTone: '#A5694F', hairColor: '#181818' },
    stats: { speed: 5, shot: 4, defense: 3, stamina: 4 },
    roster: ['ALISSON', 'MARQUINHOS', 'CASEMIRO', 'VINICIUS', 'NEYMAR'],
    flagSpec: { type: 'solid', bg: '#009B3A', fg: '#FEDF00', emblem: 'brazil' }
  },
  {
    code: 'SRB', name: 'Serbia', group: 'G',
    kit: { primary: '#C6363C', secondary: '#F5C71A', shorts: '#C6363C', socks: '#C6363C', skinTone: '#F1C27D', hairColor: '#3B281E' },
    stats: { speed: 3, shot: 4, defense: 3, stamina: 4 },
    roster: ['MILINKOVIC', 'PAVLOVIC', 'TADIC', 'VLAHOVIC', 'MITROVIC'],
    flagSpec: { type: 'solid', bg: '#C6363C', fg: '#0C4076', emblem: 'serbia' }
  },
  {
    code: 'SUI', name: 'Switzerland', group: 'G',
    kit: { primary: '#D52B1E', secondary: '#FFFFFF', shorts: '#FFFFFF', socks: '#D52B1E', skinTone: '#F1C27D', hairColor: '#4A3728' },
    stats: { speed: 4, shot: 4, defense: 4, stamina: 4 },
    roster: ['SOMMER', 'AKANJI', 'XHAKA', 'SHAKIRI', 'EMBOLO'],
    flagSpec: { type: 'solid', bg: '#D52B1E', fg: '#FFF', emblem: 'swiss' }
  },
  {
    code: 'CMR', name: 'Cameroon', group: 'G',
    kit: { primary: '#007A5E', secondary: '#FCD116', shorts: '#CE1126', socks: '#007A5E', skinTone: '#5C3824', hairColor: '#111111' },
    stats: { speed: 4, shot: 4, defense: 3, stamina: 4 },
    roster: ['ONANA', 'CASTELLETTO', 'ANGUISSA', 'MBEUMO', 'ABOUBAKAR'],
    flagSpec: { type: 'solid', bg: '#007A5E', fg: '#FCD116', emblem: 'cameroon' }
  },

  // GROUP H
  {
    code: 'POR', name: 'Portugal', group: 'H',
    kit: { primary: '#C8102E', secondary: '#006600', shorts: '#006600', socks: '#C8102E', skinTone: '#E0AC69', hairColor: '#2B1B17' },
    stats: { speed: 4, shot: 5, defense: 4, stamina: 4 },
    roster: ['COSTA', 'DIAS', 'FERNANDES', 'SILVA', 'RONALDO'],
    flagSpec: { type: 'solid', bg: '#FF0000', fg: '#006600', emblem: 'portugal' }
  },
  {
    code: 'GHA', name: 'Ghana', group: 'H',
    kit: { primary: '#FFFFFF', secondary: '#CE1126', shorts: '#FFFFFF', socks: '#FFFFFF', skinTone: '#5C3824', hairColor: '#111111' },
    stats: { speed: 5, shot: 3, defense: 3, stamina: 5 },
    roster: ['ATI-ZIGI', 'SALISU', 'PARTEY', 'KUDUS', 'AYEW'],
    flagSpec: { type: 'solid', bg: '#CE1126', fg: '#FCD116', emblem: 'ghana' }
  },
  {
    code: 'URU', name: 'Uruguay', group: 'H',
    kit: { primary: '#5CBFEB', secondary: '#111111', shorts: '#111111', socks: '#111111', skinTone: '#E0AC69', hairColor: '#1B1B1B' },
    stats: { speed: 4, shot: 4, defense: 5, stamina: 4 },
    roster: ['ROCHET', 'ARAUJO', 'VALVERDE', 'NUNEZ', 'SUAREZ'],
    flagSpec: { type: 'solid', bg: '#FFF', fg: '#0038A8', emblem: 'uruguay' }
  },
  {
    code: 'KOR', name: 'South Korea', group: 'H',
    kit: { primary: '#EC0F32', secondary: '#0047A0', shorts: '#EC0F32', socks: '#EC0F32', skinTone: '#E8BE94', hairColor: '#111111' },
    stats: { speed: 5, shot: 4, defense: 3, stamina: 5 },
    roster: ['KIM S.G.', 'KIM M.J.', 'HWANG', 'LEE', 'SON'],
    flagSpec: { type: 'solid', bg: '#FFF', fg: '#CD2E3A', emblem: 'korea' }
  }
];

export const TEAMS: TeamData[] = RAW_TEAMS.map((raw) => ({
  code: raw.code,
  name: raw.name,
  group: raw.group,
  kit: raw.kit,
  stats: raw.stats,
  roster: raw.roster,
  flagSvg: makeFlagSvg(raw)
}));

export function getTeamByCode(code: string): TeamData {
  return TEAMS.find((t) => t.code === code) ?? TEAMS[0];
}
