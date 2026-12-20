import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Crosshair,
  NavigationOff,
  X,
  Layers,
} from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { LANDMARKS, MAP_POIS, riverCenterX } from '@/constants/worldLocations';
import { drawPanipatBaseMap } from '@/utils/mapRenderer';

const LEGEND_ITEMS = [
  { color: '#ffffff', label: 'Arjun (Player)' },
  { color: '#facc15', label: 'Active Trains' },
  { color: '#60a5fa', label: '6 Railway Stations (PNP / KUN / SNP)' },
  { color: '#1756b0', label: 'Highway Toll Plazas (3)' },
  { color: '#a855f7', label: 'UNITY ONE MORE / Malls' },
  { color: '#e5a93c', label: 'PVR / Murthal / Landmarks' },
  { color: '#22c55e', label: 'Tau Devi Lal & Karna Lake Parks' },
  { color: '#10b981', label: 'Banks (CBI / PNB / PDFC)' },
  { color: '#3b82f6', label: 'Bus Stands (Panipat / Karnal / Sonipat)' },
  { color: '#ef4444', label: 'Hospitals' },
  { color: '#ff7a2b', label: 'Navigation Waypoint' },
];

export function FullMapModal() {
  const { gameManager, state } = useGame();
  const canvasRef = useRef(null);
  const viewRef = useRef({ zoom: 1.25, panX: 0, panZ: 0 });
  const dragRef = useRef(null);
  const [showLegend, setShowLegend] = useState(true);
  const [zoomDisplay, setZoomDisplay] = useState(1.25);

  const isOpen = state.activeModal?.name === 'map';

  const drawMap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isOpen) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const { zoom: mz, panX: mpx, panZ: mpz } = viewRef.current;
    const X = (x) => W / 2 + (x - mpx) * mz;
    const Z = (z) => H / 2 + (z - mpz) * mz;
    const P = state.player;

    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, W, H);

    drawPanipatBaseMap(ctx, X, Z, mz, state.mmItems);

    // City boundaries & labels (Karnal, Panipat, Sonipat)
    ctx.save();
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(X(-170), Z(-170), 410 * mz, 380 * mz);
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.55)';
    ctx.strokeRect(X(-238), Z(-1225), 555 * mz, 425 * mz);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.strokeRect(X(-255), Z(790), 575 * mz, 435 * mz);
    ctx.setLineDash([]);
    ctx.fillStyle = '#e5a93c';
    ctx.font = '700 16px Oswald, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PANIPAT', X(-165), Z(-176));
    ctx.fillStyle = '#2dd4bf';
    ctx.fillText('KARNAL', X(-230), Z(-1232));
    ctx.fillStyle = '#fb923c';
    ctx.fillText('SONIPAT', X(-248), Z(782));
    ctx.fillStyle = '#6f7b8e';
    ctx.font = '500 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NH-44 Karnal Highway', X(-120), Z(-530));
    ctx.fillText('NH-44 Sonipat Highway', X(0), Z(585));
    ctx.fillText('NH-44 Elevated Expressway', X(305), Z(-480));
    ctx.fillText('Barsat Interchange', X(365), Z(-32));
    ctx.fillText('Barsat Road', X(415), Z(-14));
    ctx.fillText('NH-44 Sewah', X(240), Z(450));
    ctx.fillText('Model Town East', X(405), Z(-110));
    ctx.fillText('Industrial Area', X(405), Z(135));
    ctx.fillText('Ring Rail Loop', X(110), Z(-196));
    ctx.fillText('Bridge', X(riverCenterX(44)), Z(44) - 12);
    ctx.fillText('Bridge', X(riverCenterX(132)), Z(132) - 12);
    ctx.restore();

    // Orbs
    state.orbsPositions.forEach((o) => {
      ctx.fillStyle = '#47c1eb';
      ctx.fillRect(X(o.x) - 3, Z(o.z) - 3, 6, 6);
    });

    // Live Trains
    (state.railwayTelemetry?.trainsMapPositions || []).forEach((tr) => {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.5;
      ctx.fillRect(X(tr.x) - 5, Z(tr.z) - 5, 10, 10);
      ctx.strokeRect(X(tr.x) - 5, Z(tr.z) - 5, 10, 10);
    });

    const drawPin = (x, z, color, label, badge = null) => {
      const px = X(x);
      const pz = Z(z);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, pz, badge ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (badge) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, px, pz + 0.5);
      }
      ctx.fillStyle = '#f2efe8';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, px, pz - 11);
    };

    LANDMARKS.forEach((lm) => drawPin(lm.x, lm.z, '#e5a93c', lm.name));
    MAP_POIS.forEach((poi) => drawPin(poi.x, poi.z, poi.color, poi.name, poi.code));

    state.openMissions.forEach((m) => {
      if (m.tx != null) drawPin(m.tx, m.tz, '#47c1eb', `Mission: ${m.title}`);
    });

    if (state.busDuty?.active && Array.isArray(state.busDuty.stops)) {
      const stops = state.busDuty.stops;
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = state.busDuty.currentStopIdx; i < stops.length; i++) {
        const s = stops[i];
        if (i === state.busDuty.currentStopIdx) ctx.moveTo(X(P.x), Z(P.z));
        ctx.lineTo(X(s.x), Z(s.z));
      }
      ctx.stroke();
      ctx.restore();
      stops.forEach((s, i) => {
        if (i < state.busDuty.currentStopIdx) return;
        const isNext = i === state.busDuty.currentStopIdx;
        drawPin(s.x, s.z, isNext ? '#22c55e' : '#15803d', s.name, String(i + 1));
      });
    }

    if (state.waypoint) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = '#ff7a2b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(P.x), Z(P.z));
      ctx.lineTo(X(state.waypoint.x), Z(state.waypoint.z));
      ctx.stroke();
      ctx.restore();
      drawPin(state.waypoint.x, state.waypoint.z, '#ff7a2b', state.waypoint.label || 'Waypoint');
    }

    // Player marker
    ctx.save();
    ctx.translate(X(P.x), Z(P.z));
    ctx.rotate(-P.face + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [isOpen, state]);

  useEffect(() => {
    if (!isOpen) return;
    viewRef.current.panX = state.player.x;
    viewRef.current.panZ = state.player.z;

    const handleResize = () => {
      const c = canvasRef.current;
      if (!c) return;
      c.width = window.innerWidth;
      c.height = window.innerHeight;
      drawMap();
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    drawMap();
  }, [drawMap]);

  if (!isOpen) return null;

  const zoomBy = (factor) => {
    viewRef.current.zoom = Math.max(0.22, Math.min(5, viewRef.current.zoom * factor));
    setZoomDisplay(Number(viewRef.current.zoom.toFixed(2)));
    drawMap();
  };

  const panTo = (tx, tz) => {
    viewRef.current.panX = tx;
    viewRef.current.panZ = tz;
    drawMap();
  };

  const recenter = () => {
    panTo(state.player.x, state.player.z);
  };

  return (
    <div className="btc-fullmap">
      <canvas
        ref={canvasRef}
        className="btc-fullmap-canvas"
        onPointerDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY, mx: viewRef.current.panX, mz: viewRef.current.panZ, moved: 0 };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current.moved = Math.max(dragRef.current.moved, Math.abs(dx) + Math.abs(dy));
          viewRef.current.panX = dragRef.current.mx - dx / viewRef.current.zoom;
          viewRef.current.panZ = dragRef.current.mz - dy / viewRef.current.zoom;
          drawMap();
        }}
        onPointerUp={(e) => {
          const canvas = canvasRef.current;
          if (dragRef.current && dragRef.current.moved < 6 && canvas) {
            const wx = (e.clientX - canvas.width / 2) / viewRef.current.zoom + viewRef.current.panX;
            const wz = (e.clientY - canvas.height / 2) / viewRef.current.zoom + viewRef.current.panZ;
            gameManager.setWaypoint(wx, wz);
          }
          dragRef.current = null;
        }}
        onWheel={(e) => {
          zoomBy(e.deltaY < 0 ? 1.15 : 0.87);
        }}
      />

      <header className="btc-map-topbar">
        <div>
          <span className="btc-brand-kicker">TACTICAL GPS · {state.locationName.toUpperCase()}</span>
          <h2>HARYANA TRI-CITY · KARNAL · PANIPAT · SONIPAT</h2>
        </div>
        <div className="btc-map-controls">
          <button type="button" className="btc-pill-btn" onClick={() => panTo(0, -1040)}>
            Karnal
          </button>
          <button type="button" className="btc-pill-btn" onClick={() => panTo(0, 0)}>
            Panipat
          </button>
          <button type="button" className="btc-pill-btn" onClick={() => panTo(0, 1040)}>
            Sonipat
          </button>
          <span className="btc-map-zoom-tag">{zoomDisplay.toFixed(1)}x</span>
          <button type="button" className="btc-pill-btn" onClick={() => zoomBy(1.25)} title="Zoom In">
            <ZoomIn size={15} />
          </button>
          <button type="button" className="btc-pill-btn" onClick={() => zoomBy(0.8)} title="Zoom Out">
            <ZoomOut size={15} />
          </button>
          <button type="button" className="btc-pill-btn" onClick={recenter} title="Center on Arjun">
            <Crosshair size={15} /> Center
          </button>
          <button type="button" className="btc-pill-btn" onClick={() => gameManager.clearWaypoint()}>
            <NavigationOff size={15} /> Clear Pin
          </button>
          <button type="button" className="btc-pill-btn" onClick={() => setShowLegend((v) => !v)}>
            <Layers size={15} /> Legend
          </button>
          <button type="button" className="btc-pill-btn btc-pill-btn--bad" onClick={() => gameManager.toggleMap(false)}>
            <X size={15} /> Close
          </button>
        </div>
      </header>

      {showLegend && (
        <aside className="btc-map-legend">
          <h4>MAP LEGEND</h4>
          <div className="btc-legend-list">
            {LEGEND_ITEMS.map((item) => (
              <div key={item.label} className="btc-legend-row">
                <span className="btc-legend-dot" style={{ background: item.color }} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
          <div className="btc-legend-footer">
            <div>Orbs: {state.player.orbs.length} / 10</div>
            <div>Landmarks: {state.player.marks.length} / 5</div>
          </div>
        </aside>
      )}

      <div className="btc-map-hint">
        Drag to pan · Scroll to zoom · Click anywhere to set navigation waypoint · Esc / M to close
      </div>
    </div>
  );
}
