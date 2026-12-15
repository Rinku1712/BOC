import React from 'react';
import { Fuel, Gauge, Lightbulb, Plane, Anchor, ShieldCheck } from 'lucide-react';

export function VehicleDashboard({ telemetry }) {
  if (!telemetry) return null;

  // Strict vehicle-type separation:
  // 1) Aircraft dashboard
  if (telemetry.kind === 'plane') {
    return (
      <div className="btc-veh-dash btc-veh-dash--plane">
        <div className="btc-veh-header">
          <Plane size={14} />
          <span>{telemetry.name.toUpperCase()}</span>
          <span className={`btc-veh-pill ${telemetry.engineOn ? 'is-on' : ''}`}>
            {telemetry.engineOn ? 'ENG ON' : 'ENG OFF'}
          </span>
        </div>
        <div className="btc-veh-primary">
          <span className="btc-veh-speed">{telemetry.speedKmh}</span>
          <span className="btc-veh-unit">KM/H</span>
          <span className="btc-veh-divider">|</span>
          <span className="btc-veh-speed">{telemetry.altitude}</span>
          <span className="btc-veh-unit">ALT M</span>
        </div>
        <div className="btc-veh-grid">
          <div className="btc-veh-cell">
            <span>THR</span>
            <strong>{telemetry.throttle}%</strong>
          </div>
          <div className="btc-veh-cell">
            <span>FUEL</span>
            <strong>{telemetry.fuel}%</strong>
          </div>
          <div className="btc-veh-cell">
            <span>GEAR</span>
            <strong className={telemetry.gearDown ? 'is-ok' : 'is-warn'}>
              {telemetry.gearDown ? 'DOWN' : 'UP'}
            </strong>
          </div>
          <div className="btc-veh-cell">
            <span>COND</span>
            <strong>{telemetry.condition}%</strong>
          </div>
        </div>
        {telemetry.advisory && <div className="btc-veh-advisory">{telemetry.advisory}</div>}
      </div>
    );
  }

  // 2) Boat dashboard
  if (telemetry.kind === 'boat') {
    return (
      <div className="btc-veh-dash btc-veh-dash--boat">
        <div className="btc-veh-header">
          <Anchor size={14} />
          <span>{telemetry.name.toUpperCase()}</span>
          <span className={`btc-veh-pill ${telemetry.engineOn ? 'is-on' : ''}`}>
            {telemetry.fuel === null ? 'OARS' : telemetry.engineOn ? 'ENG ON' : 'ENG OFF'}
          </span>
        </div>
        <div className="btc-veh-primary">
          <span className="btc-veh-speed">{telemetry.speedKmh}</span>
          <span className="btc-veh-unit">KM/H</span>
        </div>
        <div className="btc-veh-grid btc-veh-grid--compact">
          <div className="btc-veh-cell">
            <span>DRIVE</span>
            <strong>{telemetry.fuel === null ? 'MANUAL' : 'MOTOR'}</strong>
          </div>
          {telemetry.fuel !== null && (
            <div className="btc-veh-cell">
              <span>FUEL</span>
              <strong>{telemetry.fuel}%</strong>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3) Car / Road Vehicle dashboard
  return (
    <div className="btc-veh-dash btc-veh-dash--car">
      <div className="btc-veh-header">
        <Gauge size={14} />
        <span>{telemetry.name.toUpperCase()}</span>
        <span className={`btc-veh-pill ${telemetry.engineOn ? 'is-on' : ''}`}>
          {telemetry.engineOn ? 'ENG ON' : 'ENG OFF'}
        </span>
      </div>
      <div className="btc-veh-primary">
        <span className="btc-veh-speed">{telemetry.speedKmh}</span>
        <span className="btc-veh-unit">KM/H</span>
        <span className="btc-veh-gear">{telemetry.gear}</span>
      </div>
      <div className="btc-veh-grid">
        <div className="btc-veh-cell">
          <span>
            <Fuel size={11} /> FUEL
          </span>
          <strong className={telemetry.fuel < 20 ? 'is-warn' : ''}>{telemetry.fuel}%</strong>
        </div>
        <div className="btc-veh-cell">
          <span>
            <ShieldCheck size={11} /> COND
          </span>
          <strong>{telemetry.condition}%</strong>
        </div>
        <div className="btc-veh-cell">
          <span>
            <Lightbulb size={11} /> LIGHTS
          </span>
          <strong>{telemetry.headlights}</strong>
        </div>
      </div>
    </div>
  );
}
