import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  SETTINGS_KEY,
} from '@/constants/gameConstants';
import {
  DEFAULT_KEY_BINDINGS,
  KEY_BINDINGS_KEY,
} from '@/constants/keyBindings';
import { storageService } from '@/services/storageService';

export function loadSettings() {
  const saved = storageService.getJSON(SETTINGS_KEY, {});
  const merged = { ...DEFAULT_SETTINGS, ...saved };
  // Backwards compatibility with v1 settings keys
  if (saved) {
    if (saved.q && !saved.preset) merged.preset = saved.q === 'low' ? 'low' : 'high';
    if (typeof saved.music === 'number' && saved.musicVolume === undefined) merged.musicVolume = saved.music;
    if (typeof saved.master === 'number' && saved.masterVolume === undefined) merged.masterVolume = saved.master;
    if (typeof saved.sfxVolume === 'number') {
      if (saved.vehicleVolume === undefined) merged.vehicleVolume = saved.sfxVolume;
      if (saved.hornVolume === undefined) merged.hornVolume = Math.min(1, saved.sfxVolume * 0.9);
      if (saved.environmentVolume === undefined) merged.environmentVolume = saved.sfxVolume;
      if (saved.dialogueVolume === undefined) merged.dialogueVolume = saved.sfxVolume;
    }
    if (typeof saved.sens === 'number' && saved.mouseSensitivity === undefined) merged.mouseSensitivity = saved.sens;
    if (typeof saved.scale === 'number' && saved.resolutionScale === undefined) merged.resolutionScale = saved.scale;
    if (saved.shadow !== undefined && saved.shadows === undefined) merged.shadows = !!saved.shadow;
    if (saved.inv !== undefined && saved.invertY === undefined) merged.invertY = !!saved.inv;
  }
  if (merged.preset !== 'auto' && !GRAPHICS_PRESETS[merged.preset]) {
    merged.preset = 'auto';
  }
  return merged;
}

export function saveSettings(settings) {
  storageService.setJSON(SETTINGS_KEY, settings);
}

export function loadKeyBindings() {
  const saved = storageService.getJSON(KEY_BINDINGS_KEY, {});
  return { ...DEFAULT_KEY_BINDINGS, ...saved };
}

export function saveKeyBindings(bindings) {
  storageService.setJSON(KEY_BINDINGS_KEY, bindings);
}
