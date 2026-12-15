import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { VehicleDashboard } from '@/ui/vehicle-dashboard/VehicleDashboard';
import { GameButton } from '@/ui/components/GameButton';

describe('UI Components', () => {
  it('renders car dashboard without aircraft telemetry', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'car',
          name: 'Sport Coupe',
          speedKmh: 72,
          fuel: 84,
          engineOn: true,
          gear: '3',
          condition: 96,
          headlights: 'AUTO',
        }}
      />
    );
    expect(html).toContain('SPORT COUPE');
    expect(html).toContain('72');
    expect(html).toContain('FUEL');
    expect(html).toContain('LIGHTS');
    expect(html).not.toContain('ALT M');
  });

  it('renders aircraft dashboard without car headlights', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'plane',
          name: 'Light aircraft',
          speedKmh: 165,
          altitude: 120,
          throttle: 80,
          fuel: 90,
          gearDown: false,
          condition: 100,
          engineOn: true,
          advisory: '',
        }}
      />
    );
    expect(html).toContain('LIGHT AIRCRAFT');
    expect(html).toContain('ALT M');
    expect(html).toContain('GEAR');
    expect(html).not.toContain('LIGHTS');
  });

  it('renders boat dashboard cleanly', () => {
    const html = renderToString(
      <VehicleDashboard
        telemetry={{
          kind: 'boat',
          name: 'Speedboat',
          speedKmh: 45,
          engineOn: true,
          fuel: 77,
        }}
      />
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('SPEEDBOAT');
    expect(html).toContain('45');
    expect(html).toContain('77%');
    expect(html).not.toContain('ALT M');
  });

  it('renders GameButton with disabled attribute when disabled', () => {
    const html = renderToString(<GameButton disabled>Continue</GameButton>);
    expect(html).toContain('disabled');
    expect(html).toContain('Continue');
  });
});
