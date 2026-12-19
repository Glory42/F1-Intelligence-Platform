export interface LegendQuote {
  fullName: string;
  quote: string;
  attribution: string;
}

const LEGENDS: readonly LegendQuote[] = [
  {
    fullName: 'Fernando Alonso',
    quote: 'El Plan. Trust the process.',
    attribution: 'El Plan',
  },
  {
    fullName: 'Lewis Hamilton',
    quote: 'Still I Rise.',
    attribution: 'Lewis Hamilton',
  },
  {
    fullName: 'Max Verstappen',
    quote: 'Simply lovely.',
    attribution: 'Max Verstappen',
  },
  {
    fullName: 'Ayrton Senna',
    quote: 'If you no longer go for a gap that exists, you are no longer a racing driver.',
    attribution: 'Ayrton Senna',
  },
  {
    fullName: 'Michael Schumacher',
    quote: 'You should never, ever give up — keep fighting even when there is only the slightest chance.',
    attribution: 'Michael Schumacher',
  },
  {
    fullName: 'Sebastian Vettel',
    quote: 'Everyone is a Ferrari fan.',
    attribution: 'Sebastian Vettel',
  },
  {
    fullName: 'Kimi Räikkönen',
    quote: "Leave me alone, I know what I'm doing.",
    attribution: 'Kimi Räikkönen',
  },
];

function normalizeName(name: string): string {
  return name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function legendFor(fullName: string): LegendQuote | null {
  const target = normalizeName(fullName);
  return LEGENDS.find((legend) => normalizeName(legend.fullName) === target) ?? null;
}
