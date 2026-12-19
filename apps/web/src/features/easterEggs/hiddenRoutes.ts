export interface HiddenRoute {
  kicker: string;
  title: string;
  message: string;
  radio: string;
  sender: string;
  accent: string;
}

export const HIDDEN_ROUTES = {
  boxbox: {
    kicker: './radio/boxbox',
    title: 'Box box, box box.',
    message: 'You heard it over the radio: come in, the pit crew is ready. Stay calm, stop the car, and let the mechanics do their thing in 2.3 seconds.',
    radio: 'Box box, box box! Pit crew standing by.',
    sender: 'RACE ENGINEER',
    accent: '#a855f7',
  },
  undercut: {
    kicker: './radio/undercut',
    title: 'Undercut engaged.',
    message: 'Every lap you stay out is a lap they will spend behind you. Run long, stop late, and come out in clean air ahead.',
    radio: 'Undercut target: the car ahead. Push now, we box next lap.',
    sender: 'STRATEGY',
    accent: '#22c55e',
  },
  drs: {
    kicker: './radio/drs',
    title: 'DRS enabled.',
    message: 'You are within one second. The flap is open and the straight is yours. Detection point passed — send it.',
    radio: 'DRS enabled. Overtake mode available — go get them.',
    sender: 'RACE CONTROL',
    accent: '#fb923c',
  },
} as const satisfies Record<string, HiddenRoute>;
