import React, { useEffect, useRef } from 'react';
import { LANDMARKS, MAP_POIS } from '@/constants/worldLocations';
import { drawPanipatBaseMap } from '@/utils/mapRenderer';

export function Minimap({ state, mode = 'standard' }) {
  const canvasRef = useRef(null);
  const size = mode === 'compact' ? 124 : 156;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const P = state.player;
    const cx = P.x;
    const cz = P.z;
    const half = size / 2;
    const sc = size / 138;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0c1118';
    ctx.fillRect(0, 0, size, size);

    const toX = (wx) => half + (wx - cx) * sc;
    const toZ = (wz) => half + (wz - cz) * sc;

    drawPanipatBaseMap(ctx, toX, toZ, sc, state.mmItems);

    // Live Trains
    (state.railwayTelemetry?.trainsMapPositions || []).forEach((tr) => {
      const px = (tr.x - cx) * sc;
      const pz = (tr.z - cz) * sc;
      if (Math.hypot(px, pz) > half - 4) return;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(half + px - 3, half + pz - 3, 6, 6);
    });

    // POIs
    MAP_POIS.forEach((poi) => {
      const px = (poi.x - cx) * sc;
      const pz = (poi.z - cz) * sc;
      if (Math.hypot(px, pz) > half - 6) return;
      ctx.fillStyle = poi.color;
      ctx.beginPath();
      ctx.arc(half + px, half + pz, poi.category === 'rail' ? 4 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    });

    // Landmarks
    LANDMARKS.forEach((lm) => {
      const px = (lm.x - cx) * sc;
      const pz = (lm.z - cz) * sc;
      if (Math.hypot(px, pz) > half - 5) return;
      ctx.fillStyle = '#e5a93c';
      ctx.beginPath();
      ctx.arc(half + px, half + pz, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Orbs
    state.orbsPositions.forEach((o) => {
      const px = (o.x - cx) * sc;
      const pz = (o.z - cz) * sc;
      if (Math.hypot(px, pz) > half - 4) return;
      ctx.fillStyle = '#47c1eb';
      ctx.fillRect(half + px - 2, half + pz - 2, 4, 4);
    });

    // Active Bus Duty route polyline & stops
    if (state.busDuty?.active && Array.isArray(state.busDuty.stops)) {
      const stops = state.busDuty.stops;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(half, half);
      for (let idx = state.busDuty.currentStopIdx; idx < stops.length; idx++) {
        ctx.lineTo(toX(stops[idx].x), toZ(stops[idx].z));
      }
      ctx.stroke();
      ctx.restore();

      const nextStop = state.busDuty.nextStop;
      if (nextStop) {
        const px = (nextStop.x - cx) * sc;
        const pz = (nextStop.z - cz) * sc;
        const dist = Math.hypot(px, pz);
        const clamped = Math.min(dist, half - 7);
        const ang = Math.atan2(pz, px);
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(half + Math.cos(ang) * clamped, half + Math.sin(ang) * clamped, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Active Mission Markers
    state.openMissions.forEach((m) => {
      if (m.tx == null) return;
      const px = (m.tx - cx) * sc;
      const pz = (m.tz - cz) * sc;
      const dist = Math.hypot(px, pz);
      const clamped = Math.min(dist, half - 7);
      const ang = Math.atan2(pz, px);
      ctx.fillStyle = '#47c1eb';
      ctx.beginPath();
      ctx.arc(half + Math.cos(ang) * clamped, half + Math.sin(ang) * clamped, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Navigation Waypoint
    if (state.waypoint) {
      const px = (state.waypoint.x - cx) * sc;
      const pz = (state.waypoint.z - cz) * sc;
      const dist = Math.hypot(px, pz);
      const clamped = Math.min(dist, half - 7);
      const ang = Math.atan2(pz, px);
      ctx.fillStyle = '#ff7a2b';
      ctx.beginPath();
      ctx.arc(half + Math.cos(ang) * clamped, half + Math.sin(ang) * clamped, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-P.face + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [state, size]);

  return (
    <div className="btc-minimap-wrap" style={{ width: size, height: size }}>
      <canvas ref={canvasRef} width={size} height={size} className="btc-minimap-canvas" />
      <span className="btc-minimap-north">N</span>
    </div>
  );
}
