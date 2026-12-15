import { GALLERY_KEY, SAVE_KEY } from '@/constants/gameConstants';
import { getDistrictName } from '@/constants/worldLocations';
import { storageService } from '@/services/storageService';

const slotKey = (slot) => `${SAVE_KEY}.slot${slot}`;

export class SaveSystem {
  hasAutosave() {
    const data = storageService.getJSON(SAVE_KEY);
    return !!(data && data.v === 1 && data.P);
  }

  loadAutosave() {
    const data = storageService.getJSON(SAVE_KEY);
    if (data && data.v === 1 && data.P) return data;
    return null;
  }

  saveAutosave(playerState) {
    return storageService.setJSON(SAVE_KEY, {
      v: 1,
      ts: Date.now(),
      loc: getDistrictName(playerState.x, playerState.z),
      P: playerState,
    });
  }

  clearAutosave() {
    storageService.removeItem(SAVE_KEY);
  }

  getSlotInfo(slot) {
    const s = storageService.getJSON(slotKey(slot));
    return s && s.v === 1 && s.P ? s : null;
  }

  getAllSlots() {
    return [1, 2, 3].map((slot) => ({
      slot,
      data: this.getSlotInfo(slot),
    }));
  }

  saveSlot(slot, playerState, activeRoomName = null) {
    const snap = {
      v: 1,
      ts: Date.now(),
      loc: getDistrictName(playerState.x, playerState.z, activeRoomName),
      P: JSON.parse(JSON.stringify(playerState)),
    };
    storageService.setJSON(slotKey(slot), snap);
    const verify = this.getSlotInfo(slot);
    if (!verify || verify.ts !== snap.ts) return false;
    this.saveAutosave(playerState);
    return true;
  }

  getLatestAvailableSave() {
    const candidates = [];
    const auto = this.loadAutosave();
    if (auto) candidates.push({ source: 'autosave', ts: auto.ts || 0, data: auto });
    [1, 2, 3].forEach((n) => {
      const s = this.getSlotInfo(n);
      if (s) candidates.push({ source: `slot${n}`, ts: s.ts || 0, data: s });
    });
    if (!candidates.length) return null;
    candidates.sort((a, b) => b.ts - a.ts);
    return candidates[0].data;
  }

  getGallery() {
    return storageService.getJSON(GALLERY_KEY, []);
  }

  savePhoto(dataUrl, locationName) {
    const list = this.getGallery();
    const entry = {
      id: `photo_${Date.now()}`,
      url: dataUrl,
      location: locationName,
      ts: Date.now(),
    };
    const next = [entry, ...list].slice(0, 12);
    storageService.setJSON(GALLERY_KEY, next);
    return next;
  }

  deletePhoto(id) {
    const next = this.getGallery().filter((p) => p.id !== id);
    storageService.setJSON(GALLERY_KEY, next);
    return next;
  }
}
