import { Command } from 'cmdk';
import { Building2, Flag } from 'lucide-react';
import { getTeamLogo } from '@/lib/f1/teamLogos';
import { getCountryFlag } from '@/lib/f1/countryFlags';
import type { GlobalSearchResponse } from '@/types';
import { SEARCH_ITEM_CLASS, type SearchFilter, type SearchSelection } from '../searchModel';

interface Props {
  results: GlobalSearchResponse;
  activeFilter: SearchFilter;
  showRaces: boolean;
  onSelect: (selection: SearchSelection) => void;
}

export function SearchEntityGroups({ results, activeFilter, showRaces, onSelect }: Props) {
  const { drivers, teams, circuits, races } = results;

  return (
    <>
      {activeFilter === 'all' || activeFilter === 'drivers' ? (
        drivers.length > 0 && (
          <Command.Group heading="Drivers">
            {drivers.map((driver) => (
              <Command.Item
                key={driver.id}
                value={`${driver.fullName} ${driver.code} ${driver.team.name}`}
                onSelect={() => onSelect({ href: `/drivers/${driver.id}`, label: driver.fullName, detail: driver.team.name })}
                className={SEARCH_ITEM_CLASS}
              >
                <div className="flex items-center w-full">
                  <span className="relative mr-3 flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/5">
                    <span className="font-mono text-[8px] font-bold text-muted-foreground">
                      {driver.driverNumber}
                    </span>
                    {driver.headshotUrl && (
                      <img
                        src={driver.headshotUrl}
                        srcSet={driver.headshotSmallUrl ? `${driver.headshotSmallUrl} 64w, ${driver.headshotUrl} 160w` : undefined}
                        sizes="24px"
                        alt={driver.fullName}
                        width={24}
                        height={24}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-top"
                        onError={(event) => { event.currentTarget.remove(); }}
                      />
                    )}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold truncate">{driver.fullName}</span>
                      <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                        {driver.code}
                      </span>
                    </div>
                    <span className="font-mono text-[9px] text-muted-foreground truncate">
                      {driver.team.name}
                    </span>
                  </div>
                </div>
              </Command.Item>
            ))}
          </Command.Group>
        )
      ) : null}

      {activeFilter === 'all' || activeFilter === 'teams' ? (
        teams.length > 0 && (
          <Command.Group heading="Teams">
            {teams.map((team) => {
              const logo = getTeamLogo(team.teamKey);
              return (
                <Command.Item
                  key={team.id}
                  value={team.name}
                  onSelect={() => onSelect({ href: `/teams/${team.id}`, label: team.name, detail: 'Team' })}
                  className={SEARCH_ITEM_CLASS}
                >
                  <div className="flex items-center w-full">
                    {logo ? (
                      <div className="mr-3 flex h-6 w-8 shrink-0 items-center justify-center">
                        <img src={logo} alt={team.name} className="max-h-full max-w-full object-contain" />
                      </div>
                    ) : (
                      <div className="mr-3 flex h-6 w-8 shrink-0 items-center justify-center border border-white/10 bg-white/5 rounded-sm">
                        <Building2 size={12} className="opacity-50" />
                      </div>
                    )}
                    <span className="font-semibold truncate">{team.name}</span>
                  </div>
                </Command.Item>
              );
            })}
          </Command.Group>
        )
      ) : null}

      {activeFilter === 'all' || activeFilter === 'circuits' ? (
        circuits.length > 0 && (
          <Command.Group heading="Circuits">
            {circuits.map(circuit => (
              <Command.Item
                key={circuit.id}
                value={`${circuit.name} ${circuit.country} ${circuit.city}`}
                onSelect={() => onSelect({ href: `/circuits/${circuit.circuitKey}`, label: circuit.name, detail: `${circuit.city}, ${circuit.country}` })}
                className={SEARCH_ITEM_CLASS}
              >
                <div className="flex items-center w-full">
                  <div className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-white/5 text-xs">
                    {getCountryFlag(circuit.country)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold truncate">{circuit.name}</span>
                    <span className="font-mono text-[9px] text-muted-foreground truncate">{circuit.country}, {circuit.city}</span>
                  </div>
                </div>
              </Command.Item>
            ))}
          </Command.Group>
        )
      ) : null}

      {(activeFilter === 'races' || (activeFilter === 'all' && showRaces)) && races.length > 0 && (
        <Command.Group heading="Races">
          {races.map((race) => (
            <Command.Item
              key={race.id}
              value={`${race.name} ${race.year} round ${race.roundNumber} ${race.circuitName} ${race.winner?.fullName ?? ''} ${race.winner?.code ?? ''}`}
              onSelect={() => onSelect({
                href: `/races/${race.id}`,
                label: race.name,
                detail: `${race.year} · Round ${race.roundNumber}`,
              })}
              className={SEARCH_ITEM_CLASS}
            >
              <div className="flex items-center w-full">
                <Flag size={13} className="mr-3 shrink-0 text-muted-foreground" />
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{race.name}</span>
                    <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                      {race.year}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-muted-foreground truncate">
                    R{race.roundNumber} · {race.circuitName}{race.winner ? ` · ${race.winner.code}` : ''}
                  </span>
                </div>
              </div>
            </Command.Item>
          ))}
        </Command.Group>
      )}
    </>
  );
}
