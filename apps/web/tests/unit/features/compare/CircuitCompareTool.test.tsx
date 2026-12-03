// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { CircuitCompareTool } from '@/features/compare/components/CircuitCompareTool';
import { openShareDialog } from '@/components/data/shareDialog';
import { server } from '../../../support/msw/server';
import { circuit, driver, driverB, team } from '../../../support/msw/fixtures';
import type { Circuit, CircuitDetailResponse, Driver } from '@/types';

vi.mock('@/components/data/shareDialog', () => ({ openShareDialog: vi.fn() }));

const API = 'http://localhost:8787';
const hockenheim: Circuit = {
  ...circuit, id: 6, circuitKey: 'hockenheimring', name: 'Hockenheimring', country: 'Germany', city: 'Hockenheim',
  lapCount: 67, trackLengthKm: '4.574', numberOfCorners: 17,
};

function detail(forCircuit: Circuit, winner: Driver, wins: number, year: number): CircuitDetailResponse {
  return {
    circuit: forCircuit,
    history: [{ raceId: 1, raceName: 'Test Grand Prix', raceDate: `${year}-07-01`, year, hasSprint: false, winner }],
    outlinePath: null,
    fastestLap: null,
    dominance: {
      all: { constructors: [{ team, wins }], drivers: [{ driver: winner, wins }] },
      modern: { constructors: [], drivers: [] },
      legacy: { constructors: [], drivers: [] },
      nineties: { constructors: [], drivers: [] },
    },
    weatherStats: { dry: 1, wet: 0, mixed: 0, unknown: 0 },
    qualifyingImpact: { poleToWinRate: 0.5, avgWinnerGridPos: 1.8 },
    safetyCarStats: { avgScLaps: 2, scRaceRate: 0.3 },
  };
}

beforeEach(() => {
  window.history.replaceState({}, '', '/compare/circuits?a=monza&b=hockenheimring');
  server.use(
    http.get(`${API}/api/races/circuit/monza`, () => HttpResponse.json({ data: detail(circuit, driver, 5, 2025), error: null })),
    http.get(`${API}/api/races/circuit/hockenheimring`, () => HttpResponse.json({ data: detail(hockenheim, driverB, 4, 2019), error: null })),
  );
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => undefined } });
});

describe('CircuitCompareTool', () => {
  it('reads the pair from the URL and compares stats and winners', async () => {
    render(<CircuitCompareTool circuits={[circuit, hockenheim]} />);

    await waitFor(() => expect(screen.getByText('Max Verstappen (2025)')).toBeInTheDocument());
    expect(screen.getByText('5.793 km')).toBeInTheDocument();
    expect(screen.getByText('4.574 km')).toBeInTheDocument();
    expect(screen.getByText('Charles Leclerc (2019)')).toBeInTheDocument();
    expect(screen.getByText('Red Bull Racing · 5')).toBeInTheDocument();
  });

  it('swaps the pair and writes it back to the URL', async () => {
    render(<CircuitCompareTool circuits={[circuit, hockenheim]} />);
    await waitFor(() => expect(screen.getByText('Max Verstappen (2025)')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /swap/i }));

    await waitFor(() => expect(window.location.search).toBe('?a=hockenheimring&b=monza'));
  });

  it('shares the comparison URL through the global share dialog', async () => {
    render(<CircuitCompareTool circuits={[circuit, hockenheim]} />);
    await waitFor(() => expect(screen.getByText('Max Verstappen (2025)')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Share this comparison' }));

    expect(openShareDialog).toHaveBeenCalledWith({
      title: 'Autodromo Nazionale Monza vs Hockenheimring | F1 Intelligence Platform',
      url: expect.stringContaining('/compare/circuits?a=monza&b=hockenheimring'),
    });
  });

  it('changes a side from the picker', async () => {
    render(<CircuitCompareTool circuits={[circuit, hockenheim]} />);
    await waitFor(() => expect(screen.getByText('Max Verstappen (2025)')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Circuit A/ }));
    const pickerA = screen.getByPlaceholderText('Search Circuit A...');
    fireEvent.change(pickerA, { target: { value: 'hocken' } });
    fireEvent.click(screen.getAllByText('Hockenheimring')[0]);

    await waitFor(() => expect(window.location.search).toBe('?a=hockenheimring&b=hockenheimring'));
  });
});
