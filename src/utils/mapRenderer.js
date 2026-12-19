import {
  GRID_RANGE,
  GRID_STEP,
  LAKE_CENTER,
  RAIL_LOOP,
  REGIONAL_RAIL_LOOP,
} from '@/constants/gameConstants';
import { REGIONAL_ROAD_SEGMENTS } from '@/game/world/buildings/RegionalCitiesBuilder';
import { riverCenterX, riverHalfWidth } from '@/constants/worldLocations';

function traceRectLoopPath(ctx, X, Z, loopCfg, off) {
  const wx = loopCfg.westX - off;
  const ex = loopCfg.eastX + off;
  const nz = loopCfg.northZ - off;
  const sz = loopCfg.southZ + off;
  const r = loopCfg.innerRadius + off;

  const xLeft = X(wx);
  const xRight = X(ex);
  const zTop = Z(nz);
  const zBot = Z(sz);
  const rad = r * (X(1) - X(0));

  ctx.beginPath();
  ctx.moveTo(xLeft + rad, zTop);
  ctx.lineTo(xRight - rad, zTop);
  ctx.arcTo(xRight, zTop, xRight, zTop + rad, rad);
  ctx.lineTo(xRight, zBot - rad);
  ctx.arcTo(xRight, zBot, xRight - rad, zBot, rad);
  ctx.lineTo(xLeft + rad, zBot);
  ctx.arcTo(xLeft, zBot, xLeft, zBot - rad, rad);
  ctx.lineTo(xLeft, zTop + rad);
  ctx.arcTo(xLeft, zTop, xLeft + rad, zTop, rad);
  ctx.closePath();
}

export function drawPanipatBaseMap(ctx, X, Z, scale, mmItems) {
  // Regional Haryana Terrain bounds (Panipat + Karnal + Sonipat)
  ctx.fillStyle = '#13251a';
  ctx.fillRect(X(-1520), Z(-1520), 3040 * scale, 3040 * scale);

  // Flat Haryana Agricultural Fields & NW Babarpur Johad Pond
  ctx.fillStyle = '#1c3b20';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const fx = -460 + col * 78;
      const fz = -430 + row * 68;
      if (Math.abs(fx - -120) < 42 || Math.abs(fz - -440) < 34 || Math.hypot(fx - -320, fz - -235) < 55) continue;
      ctx.fillRect(X(fx - 32), Z(fz - 26), 64 * scale, 52 * scale);
    }
  }
  ctx.fillStyle = '#1b557c';
  ctx.beginPath();
  ctx.arc(X(-320), Z(-205), 20 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Tau Devi Lal Park footprint (395, -225, 110x88)
  ctx.fillStyle = '#1d4d27';
  ctx.fillRect(X(340), Z(-269), 110 * scale, 88 * scale);
  ctx.strokeStyle = '#9c4a3a';
  ctx.lineWidth = Math.max(1, 1.5 * scale);
  ctx.strokeRect(X(340), Z(-269), 110 * scale, 88 * scale);
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(X(395), Z(-225), 5.5 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Lake + Sand beach
  ctx.fillStyle = '#a59462';
  ctx.beginPath();
  ctx.arc(X(LAKE_CENTER.x), Z(LAKE_CENTER.z), LAKE_CENTER.sandRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b557c';
  ctx.beginPath();
  ctx.arc(X(LAKE_CENTER.x), Z(LAKE_CENTER.z), LAKE_CENTER.waterRadius * scale, 0, Math.PI * 2);
  ctx.fill();

  // Western River
  ctx.fillStyle = '#1b557c';
  ctx.beginPath();
  for (let z = -100; z <= 350; z += 10) {
    const px = X(riverCenterX(z) - riverHalfWidth(z));
    const pz = Z(z);
    if (z === -100) ctx.moveTo(px, pz);
    else ctx.lineTo(px, pz);
  }
  for (let z = 350; z >= -100; z -= 10) {
    ctx.lineTo(X(riverCenterX(z) + riverHalfWidth(z)), Z(z));
  }
  ctx.closePath();
  ctx.fill();

  // Roads: City grid + Spine + Airport + Stations + Barsat Rd + East/North/Sewah Expansion (all endpoints connected)
  ctx.strokeStyle = '#363d4b';
  ctx.lineWidth = Math.max(2, 10 * scale);
  ctx.beginPath();
  for (const i of GRID_RANGE) {
    const p = i * GRID_STEP;
    ctx.moveTo(X(p), Z(-137));
    ctx.lineTo(X(p), Z(137));
    ctx.moveTo(X(-137), Z(p));
    ctx.lineTo(X(137), Z(p));
  }
  // Spine & civic links
  ctx.moveTo(X(190), Z(-168));
  ctx.lineTo(X(190), Z(132));
  [-88, -44, 0, 132].forEach((z) => {
    ctx.moveTo(X(132), Z(z));
    ctx.lineTo(X(244), Z(z));
  });
  // Airport road & terminal east connector
  ctx.moveTo(X(0), Z(132));
  ctx.lineTo(X(0), Z(250));
  ctx.moveTo(X(0), Z(250));
  ctx.lineTo(X(205), Z(250));
  // River bridge roads
  ctx.moveTo(X(-310), Z(44));
  ctx.lineTo(X(-132), Z(44));
  ctx.moveTo(X(-330), Z(132));
  ctx.lineTo(X(-132), Z(132));
  // Station access & Perimeter ring roads (no road cuts through station platforms, Mandi, or Tau Devi Lal Park)
  ctx.moveTo(X(-132), Z(-172));
  ctx.lineTo(X(244), Z(-172)); // North city connector
  ctx.moveTo(X(44), Z(-172));
  ctx.lineTo(X(44), Z(-275)); // North-East Ave across north_e_x fatak -> North City Connector
  ctx.moveTo(X(132), Z(-132));
  ctx.lineTo(X(132), Z(-275)); // North-East ROB Avenue & Flyover Corridor
  ctx.moveTo(X(0), Z(-238));
  ctx.lineTo(X(48), Z(-238));
  ctx.moveTo(X(0), Z(-217));
  ctx.lineTo(X(0), Z(-275)); // North Station forecourt -> Sector 11-12
  ctx.moveTo(X(244), Z(0));
  ctx.lineTo(X(535), Z(0)); // Barsat Rd (x=260 crossing -> UNITY ONE MORE & PVR)
  ctx.moveTo(X(295), Z(-275));
  ctx.lineTo(X(295), Z(175));
  ctx.moveTo(X(295), Z(-66));
  ctx.lineTo(X(280), Z(-66)); // East Station forecourt
  ctx.moveTo(X(-132), Z(0));
  ctx.lineTo(X(-188), Z(0)); // West crossing at z=0 clear of West Station at z=-70
  ctx.moveTo(X(-188), Z(44));
  ctx.lineTo(X(-188), Z(-75));
  ctx.moveTo(X(-188), Z(-70));
  ctx.lineTo(X(-173), Z(-70)); // West Station forecourt
  // East/West/South Airport Bypass & Sewah Highway
  ctx.moveTo(X(244), Z(-172));
  ctx.lineTo(X(244), Z(240));
  ctx.lineTo(X(205), Z(240));
  ctx.lineTo(X(205), Z(460));
  ctx.moveTo(X(-195), Z(132));
  ctx.lineTo(X(-195), Z(350));
  ctx.lineTo(X(205), Z(350));
  // Expanded Panipat East Arterials & Sewah NH-44 (clear of Tau Devi Lal Park)
  ctx.moveTo(X(360), Z(-165));
  ctx.lineTo(X(360), Z(460));
  ctx.moveTo(X(440), Z(-165));
  ctx.lineTo(X(440), Z(175));
  ctx.moveTo(X(462), Z(-275));
  ctx.lineTo(X(462), Z(-165));
  ctx.moveTo(X(395), Z(-165));
  ctx.lineTo(X(395), Z(-181));
  ctx.moveTo(X(515), Z(-165));
  ctx.lineTo(X(515), Z(175));
  ctx.moveTo(X(515), Z(-78));
  ctx.lineTo(X(546), Z(-78));
  ctx.moveTo(X(515), Z(78));
  ctx.lineTo(X(546), Z(78));
  ctx.moveTo(X(295), Z(-90));
  ctx.lineTo(X(515), Z(-90));
  ctx.moveTo(X(295), Z(-165));
  ctx.lineTo(X(515), Z(-165));
  ctx.moveTo(X(0), Z(-275));
  ctx.lineTo(X(462), Z(-275));
  ctx.moveTo(X(295), Z(90));
  ctx.lineTo(X(515), Z(90));
  ctx.moveTo(X(295), Z(175));
  ctx.lineTo(X(515), Z(175));
  ctx.moveTo(X(0), Z(350));
  ctx.lineTo(X(0), Z(460));
  ctx.moveTo(X(-53), Z(460));
  ctx.lineTo(X(360), Z(460));
  // North & West Haryana Plains Rural Closed Loop (extended north for Karnal Road Toll Plaza)
  ctx.moveTo(X(-120), Z(-132));
  ctx.lineTo(X(-120), Z(-440));
  ctx.moveTo(X(-425), Z(-440));
  ctx.lineTo(X(-120), Z(-440));
  ctx.moveTo(X(-425), Z(-275));
  ctx.lineTo(X(0), Z(-275));
  ctx.moveTo(X(-425), Z(-440));
  ctx.lineTo(X(-425), Z(44));
  ctx.lineTo(X(-300), Z(44));
  ctx.moveTo(X(-330), Z(44));
  ctx.lineTo(X(-330), Z(132));
  // Regional Inter-City Highways & Karnal + Sonipat City Road Networks
  REGIONAL_ROAD_SEGMENTS.forEach((s) => {
    ctx.moveTo(X(s.x0), Z(s.z0));
    ctx.lineTo(X(s.x1), Z(s.z1));
  });
  ctx.stroke();

  // Karna Lake Park (Karnal)
  ctx.fillStyle = '#1d4d27';
  ctx.fillRect(X(-238), Z(-1037), 66 * scale, 74 * scale);
  ctx.fillStyle = '#1b557c';
  ctx.beginPath();
  ctx.arc(X(-205), Z(-1000), 20 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Sewah Bus Stand, Unity One More, Karnal/Sonipat Bus Stands & 3 Toll Plazas
  ctx.fillStyle = '#475569';
  ctx.fillRect(X(76), Z(466), 88 * scale, 48 * scale);
  ctx.fillRect(X(164), Z(-1187), 42 * scale, 30 * scale); // Karnal Bus Stand
  ctx.fillRect(X(-135), Z(1161), 34 * scale, 30 * scale); // Sonipat Bus Stand
  ctx.fillStyle = '#3b2f3d';
  ctx.fillRect(X(534), Z(-32), 56 * scale, 64 * scale);
  ctx.fillStyle = '#1756b0';
  ctx.fillRect(X(-134), Z(-362), 28 * scale, 14 * scale);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(X(-134), Z(-692), 28 * scale, 14 * scale);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(X(-14), Z(683), 28 * scale, 14 * scale);

  // Bridges
  ctx.fillStyle = '#b4bcc8';
  [44, 132].forEach((zb) => {
    const bx = riverCenterX(zb);
    const bw = 2 * (riverHalfWidth(zb) + 7);
    ctx.fillRect(X(bx - bw / 2), Z(zb - 5), bw * scale, 10 * scale);
  });

  // Airport apron & runway (x = -108..195)
  ctx.fillStyle = '#343840';
  ctx.fillRect(X(-60), Z(245), 120 * scale, 26 * scale);
  ctx.fillStyle = '#242830';
  ctx.fillRect(X(-108), Z(277), 303 * scale, 26 * scale);

  // Connected Dual-Track Perimeter Railway Loop + Regional Karnal–Panipat–Sonipat Mainline
  ctx.save();
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.strokeStyle = '#9aa3b2';
  ctx.setLineDash([7, 4]);
  traceRectLoopPath(ctx, X, Z, RAIL_LOOP, 0);
  ctx.stroke();
  traceRectLoopPath(ctx, X, Z, RAIL_LOOP, RAIL_LOOP.trackOffset);
  ctx.stroke();
  ctx.strokeStyle = '#cbd5e1';
  traceRectLoopPath(ctx, X, Z, REGIONAL_RAIL_LOOP, 0);
  ctx.stroke();
  traceRectLoopPath(ctx, X, Z, REGIONAL_RAIL_LOOP, REGIONAL_RAIL_LOOP.trackOffset);
  ctx.stroke();
  ctx.restore();

  // Elevated Flyovers (North-East ROB, Sector 13–14 Flyover & Haryana Elevated Expressway + Barsat Interchange)
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = Math.max(2, 7.5 * scale);
  ctx.beginPath();
  ctx.moveTo(X(132), Z(-136));
  ctx.lineTo(X(132), Z(-236));
  ctx.moveTo(X(88), Z(-38));
  ctx.lineTo(X(88), Z(126));
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(2.5, 9 * scale);
  ctx.beginPath();
  ctx.moveTo(X(295), Z(-854));
  ctx.lineTo(X(295), Z(834));
  ctx.moveTo(X(290), Z(-21));
  ctx.lineTo(X(410), Z(-21));
  ctx.moveTo(X(290), Z(21));
  ctx.lineTo(X(410), Z(21));
  ctx.stroke();

  // Buildings
  ctx.fillStyle = '#2d3544';
  mmItems.forEach(([x, z, w, d]) => {
    ctx.fillRect(X(x - w / 2), Z(z - d / 2), w * scale, d * scale);
  });
}
