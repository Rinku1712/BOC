import * as THREE from 'three';
import { CORE_MISSIONS, PHONE_STORY_EVENTS, SIDE_MISSIONS } from '@/game/data/missions/missionsData';
import { LANDMARKS, ORB_SPOTS } from '@/constants/worldLocations';

export class MissionManager {
  constructor(scene) {
    this.scene = scene;
    this.missions = [...CORE_MISSIONS];
    this.sideBeams = {};
  }

  addSideMission(id, player, toast) {
    if (this.missions.find((m) => m.id === id) || player.done.includes(id)) return;
    const s = SIDE_MISSIONS[id];
    if (!s) return;
    player.flags['s_' + id] = 1;
    this.missions.unshift({
      id,
      t: s.t,
      d: s.d,
      r: s.r,
      tx: s.tx,
      tz: s.tz,
      pr: (P) => [Math.hypot(P.x - s.tx, P.z - s.tz) < 7 ? 1 : 0, 1],
    });
    if (!this.sideBeams[id]) {
      const g = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 1.6, 40, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x66e0ff,
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      g.position.set(s.tx, 20, s.tz);
      g.userData.dynamic = true;
      this.scene.add(g);
      this.sideBeams[id] = g;
    }
    this.sideBeams[id].visible = true;
    if (toast) toast('New mission: ' + s.t);
  }

  syncWithPlayer(player) {
    this.missions = [...CORE_MISSIONS];
    Object.values(this.sideBeams).forEach((b) => {
      b.visible = false;
    });
    Object.keys(SIDE_MISSIONS).forEach((id) => {
      if (player.flags['s_' + id] && !player.done.includes(id)) {
        this.addSideMission(id, player, null);
      }
    });
  }

  checkProgress(player, toast) {
    let changed = false;
    this.missions.forEach((m) => {
      const k = m.id || m.t;
      if (player.done.includes(k)) return;
      const [a, b] = m.pr(player, ORB_SPOTS.length);
      if (a >= b) {
        player.done.push(k);
        player.money += m.r;
        player.rep++;
        player.bankLog.unshift({
          id: `mis_${Date.now()}_${k}`,
          label: `Mission: ${m.t}`,
          amount: m.r,
          ts: Date.now(),
        });
        if (this.sideBeams[k]) this.sideBeams[k].visible = false;
        toast(`Mission complete: ${m.t}  +₹${m.r}`);
        changed = true;
      }
    });
    return changed;
  }

  checkPickupsAndLandmarks(player, orbs, toast) {
    let changed = false;
    orbs.forEach((o) => {
      if (player.orbs.includes(o.userData.id)) return;
      if (Math.hypot(o.position.x - player.x, o.position.z - player.z) < 1.6 && player.y < 2.5) {
        player.orbs.push(o.userData.id);
        player.money += 50;
        toast('Hidden orb found  +₹50');
        changed = true;
      }
    });

    let nearLandmark = null;
    LANDMARKS.forEach((lm, i) => {
      const d = Math.hypot(lm.x - player.x, lm.z - player.z);
      if (d < 5 && !player.marks.includes(i)) {
        player.marks.push(i);
        toast('Landmark discovered: ' + lm.name);
        changed = true;
      }
      if (d < 9) nearLandmark = lm.name;
    });

    return { changed, nearLandmark };
  }

  getOpenMissions(player) {
    return this.missions
      .filter((m) => !player.done.includes(m.id || m.t))
      .map((m) => {
        const [a, b] = m.pr(player, ORB_SPOTS.length);
        return {
          id: m.id || m.t,
          title: m.t,
          description: m.d,
          reward: m.r,
          progress: a,
          target: b,
          tx: m.tx ?? null,
          tz: m.tz ?? null,
          distance: m.tx != null ? Math.round(Math.hypot(player.x - m.tx, player.z - m.tz)) : null,
        };
      });
  }

  getCompletedMissions(player) {
    return this.missions
      .filter((m) => player.done.includes(m.id || m.t))
      .map((m) => ({
        id: m.id || m.t,
        title: m.t,
        description: m.d,
        reward: m.r,
      }));
  }

  findNextStoryEvent(player) {
    return PHONE_STORY_EVENTS.find((ev) => !player.fired.includes(ev.id) && ev.when(player)) || null;
  }

  restartCurrentMission(player, toast) {
    const active = this.missions.find((m) => !player.done.includes(m.id || m.t));
    if (!active) {
      toast('No active mission to restart');
      return false;
    }
    const k = active.id || active.t;
    if (SIDE_MISSIONS[k]) {
      player.done = player.done.filter((x) => x !== k);
      player.x = -22;
      player.z = -18;
      player.y = 0;
    } else if (k === 'core_orbs_5' || k === 'core_mystery') {
      player.orbs = [];
    } else if (k === 'core_welcome' || k === 'core_explorer') {
      player.marks = [];
    } else if (k === 'core_kabir') {
      delete player.flags.kabir;
    } else if (k === 'core_locals') {
      ['maya', 'rahul', 'vikram'].forEach((x) => delete player.flags[x]);
    }
    toast('Mission restarted: ' + active.t);
    return true;
  }
}
