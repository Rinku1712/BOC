import * as THREE from 'three';

export const CONTRACT_MISSIONS = {
  emergency_medical_supply: {
    id: 'emergency_medical_supply',
    title: 'Emergency Medical Supply',
    kicker: 'MEDICAL DISPATCH',
    story: 'Urgent trauma & life-saving medical supplies need fast transport to Government Hospital Emergency Ward.',
    accent: 0xef4444,
    pickup: {
      name: 'Barsat Medical Depot',
      x: 396,
      z: 12,
      prompt: 'Collect emergency medical kit at Barsat Medical Depot',
    },
    dropoff: {
      name: 'Government Hospital Emergency',
      x: 162,
      z: -127,
      prompt: 'Deliver medical supplies to Government Hospital',
    },
    basePay: 650,
    timeLimitSec: 160,
    bonusPay: 250,
  },
  official_document_delivery: {
    id: 'official_document_delivery',
    title: 'Official Document Delivery',
    kicker: 'GOVT COURIER',
    story: 'Collect sealed judicial records from District Court & Govt Complex and deliver them to Civic Administration Office.',
    accent: 0xf59e0b,
    pickup: {
      name: 'District Court & Govt Office',
      x: 207,
      z: -666,
      prompt: 'Collect sealed govt documents at District Court Office',
    },
    dropoff: {
      name: 'Panipat Civic Admin Office',
      x: 184,
      z: -22,
      prompt: 'Deliver official documents to Panipat Civic Admin Office',
    },
    basePay: 800,
    timeLimitSec: 0,
    bonusPay: 0,
  },
};

export class ContractMissionSystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.mission = null;
    this.phase = 'idle'; // 'idle' | 'pickup' | 'deliver'
    this.elapsedSec = 0;
    this.timeLeftSec = 0;
    this.distanceMeters = 0;
    this._lastX = 0;
    this._lastZ = 0;
    this.lastSummary = null;

    // Lightweight reusable 3D beacon + package prop
    this.marker = new THREE.Group();
    this.marker.visible = false;
    this.marker.userData.dynamic = true;

    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 12, 1, true), this.beamMat);
    this.beamMesh.position.y = 17;

    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.08;

    this.crateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.7, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    this.crateMesh.position.y = 0.42;

    this.marker.add(this.beamMesh, this.ringMesh, this.crateMesh);
    scene.add(this.marker);
  }

  startMission(id, player, { startAtDeliver = false, toast = null, navigationSystem = null } = {}) {
    const def = CONTRACT_MISSIONS[id];
    if (!def) return false;
    if (this.active) {
      toast?.(`Finish or cancel "${this.mission.title}" first`);
      return false;
    }
    this.mission = def;
    this.active = true;
    this.phase = startAtDeliver ? 'deliver' : 'pickup';
    this.elapsedSec = 0;
    this.timeLeftSec = def.timeLimitSec || 0;
    this.distanceMeters = 0;
    this._lastX = player?.x ?? 0;
    this._lastZ = player?.z ?? 0;

    this.beamMat.color.setHex(def.accent);
    this._syncMarker(navigationSystem);
    if (startAtDeliver) {
      toast?.(`${def.title}: Package collected! Head to ${def.dropoff.name}`);
    } else {
      toast?.(`Accepted: ${def.title} — Pick up at ${def.pickup.name}`);
    }
    return true;
  }

  _syncMarker(navigationSystem = null) {
    if (!this.active || !this.mission) {
      this.marker.visible = false;
      return;
    }
    const target = this.phase === 'pickup' ? this.mission.pickup : this.mission.dropoff;
    this.marker.position.set(target.x, 0, target.z);
    this.crateMesh.visible = this.phase === 'pickup';
    this.marker.visible = true;
    navigationSystem?.setWaypoint?.(target.x, target.z, target.name);
  }

  cancelMission(toast = null, navigationSystem = null) {
    if (!this.active) return false;
    const prevTitle = this.mission?.title || 'Mission';
    this.active = false;
    this.mission = null;
    this.phase = 'idle';
    this.marker.visible = false;
    navigationSystem?.clearWaypoint?.();
    toast?.(`Cancelled: ${prevTitle}`);
    return true;
  }

  _completeMission(player, audioSystem = null, navigationSystem = null) {
    const def = this.mission;
    const onTimeBonus = def.timeLimitSec > 0 && this.timeLeftSec > 0 ? def.bonusPay : 0;
    const totalEarned = def.basePay + onTimeBonus;
    const summary = {
      id: def.id,
      title: def.title,
      pickupName: def.pickup.name,
      dropoffName: def.dropoff.name,
      distanceKm: Math.round((this.distanceMeters / 1000) * 100) / 100,
      timeSec: Math.round(this.elapsedSec),
      basePay: def.basePay,
      bonusPay: onTimeBonus,
      totalEarned,
    };

    // Disarm BEFORE crediting wallet to prevent duplicate rewards
    this.active = false;
    this.mission = null;
    this.phase = 'idle';
    this.marker.visible = false;
    this.lastSummary = summary;
    navigationSystem?.clearWaypoint?.();

    if (player) {
      player.money = (player.money || 0) + totalEarned;
      player.rep = (player.rep || 0) + 2;
      if (Array.isArray(player.bankLog)) {
        player.bankLog.unshift({
          id: `cnt_${Date.now()}`,
          label: `${summary.title}`,
          amount: totalEarned,
          ts: Date.now(),
        });
      }
      if (Array.isArray(player.done) && !player.done.includes(def.id)) {
        player.done.push(def.id);
      }
    }
    audioSystem?.coin?.();
    return summary;
  }

  update(dt, { player, toast = null, audioSystem = null, navigationSystem = null } = {}) {
    if (!this.active || !this.mission || !player) return null;

    this.elapsedSec += dt;
    if (this.mission.timeLimitSec > 0 && this.timeLeftSec > 0) {
      const prevLeft = this.timeLeftSec;
      this.timeLeftSec = Math.max(0, this.timeLeftSec - dt);
      if (prevLeft > 0 && this.timeLeftSec === 0) {
        toast?.('Express timer expired — finish delivery for base pay');
      }
    }

    const stepDist = Math.hypot(player.x - this._lastX, player.z - this._lastZ);
    if (stepDist > 0.02 && stepDist < 20) {
      this.distanceMeters += stepDist;
    }
    this._lastX = player.x;
    this._lastZ = player.z;

    if (this.marker.visible) {
      this.ringMesh.scale.setScalar(1 + Math.sin(performance.now() / 260) * 0.07);
    }

    const target = this.phase === 'pickup' ? this.mission.pickup : this.mission.dropoff;
    const dTarget = Math.hypot(player.x - target.x, player.z - target.z);
    if (this.phase === 'pickup' && dTarget <= 6.8 && Math.abs(player.y || 0) < 3.0) {
      this.phase = 'deliver';
      audioSystem?.ding?.();
      this._syncMarker(navigationSystem);
      toast?.(`Collected! Now deliver to ${this.mission.dropoff.name}`);
      return { pickedUp: true };
    }

    if (this.phase === 'deliver' && dTarget <= 7.2 && Math.abs(player.y || 0) < 3.0) {
      const summary = this._completeMission(player, audioSystem, navigationSystem);
      toast?.(`${summary.title} complete! +₹${summary.totalEarned}`);
      return { completed: true, summary };
    }

    return null;
  }

  getSnapshot(player) {
    if (!this.active || !this.mission) return { active: false };
    const target = this.phase === 'pickup' ? this.mission.pickup : this.mission.dropoff;
    const distance = player ? Math.round(Math.hypot(player.x - target.x, player.z - target.z)) : 0;
    return {
      active: true,
      id: this.mission.id,
      title: this.mission.title,
      kicker: this.mission.kicker,
      phase: this.phase,
      objective: target.prompt,
      targetName: target.name,
      tx: target.x,
      tz: target.z,
      distance,
      timeLeftSec: this.mission.timeLimitSec > 0 ? Math.ceil(this.timeLeftSec) : null,
      basePay: this.mission.basePay,
      bonusPay: this.mission.bonusPay,
    };
  }
}
