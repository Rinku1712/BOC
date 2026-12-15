import { WORLD_BOUNDS, LAKE_CENTER } from '@/constants/gameConstants';
import { normalizeAngle } from '@/utils/math';

export function updatePlayerMovement({
  player,
  keys,
  joy,
  yaw,
  dt,
  isVehicleControlled,
  sitting,
  swimming,
  collisionSystem,
}) {
  const sprintKey = keys.ShiftLeft || keys.ShiftRight;
  const moveRight = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  const moveBack = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;

  let ix = moveRight;
  let iz = moveBack;
  const il = Math.hypot(ix, iz);
  if (il > 1) {
    ix /= il;
    iz /= il;
  }

  const sprint = sprintKey && player.st > 1 && il > 0.1;
  const speed = (sprint ? 9 : 5) * il * (swimming ? 0.5 : 1);

  if (il > 0.05 && !isVehicleControlled && !sitting) {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const dx = ix * c + iz * s;
    const dz = -ix * s + iz * c;
    const targetFace = Math.atan2(dx, dz);
    const diff = normalizeAngle(targetFace - player.face);
    player.face += diff * Math.min(1, dt * 12);
    const stepX = (dx / il) * speed * dt;
    const stepZ = (dz / il) * speed * dt;
    const sub = Math.max(1, Math.min(4, Math.ceil(Math.hypot(stepX, stepZ) / 0.35)));
    for (let k = 0; k < sub; k++) {
      player.x += stepX / sub;
      player.z += stepZ / sub;
      collisionSystem.resolveEntity(player, 0.58, false);
    }
  }

  player.st = Math.max(0, Math.min(100, player.st + (sprint ? -18 : 12) * dt));

  const gY = collisionSystem.getGroundY(player.x, player.z, player.y);
  if (!Number.isFinite(player.y)) player.y = gY;
  if (keys.Space && player.y <= gY + 0.001 && !isVehicleControlled && !sitting) {
    player.vy = 7.5;
  }
  player.vy -= 20 * dt;
  player.y = Math.max(gY, player.y + player.vy * dt);
  if (player.y === gY && player.vy < 0) {
    player.vy = 0;
  }

  player.moving = il > 0.05 ? (sprint ? 1.6 : 1) : 0;
  player.walk += dt * (sprint ? 12 : 8) * (player.moving ? 1 : 0);

  return { il, sprint };
}

export function clampPlayerToWorld(player) {
  player.x = Math.max(-WORLD_BOUNDS, Math.min(WORLD_BOUNDS, player.x));
  player.z = Math.max(-WORLD_BOUNDS, Math.min(WORLD_BOUNDS, player.z));
  if (Math.hypot(player.x - LAKE_CENTER.x, player.z - LAKE_CENTER.z) < 54) {
    player.y = Math.max(player.y, 0);
  }
}
