export function getActivePrompt({
  dlgOn,
  menuOpen,
  cinematic,
  drivingCar,
  flyingPlane,
  sailingBoat,
  sitting,
  nearBoat,
  nearDoor,
  nearSpot,
  nearPlane,
  nearNpc,
  nearCar,
  nearLandmark,
  npcDialogues,
  tollPrompt,
}) {
  if (dlgOn || menuOpen || cinematic) return null;
  if (sitting) return '[E] Stand up';
  if (flyingPlane) return null;
  if (sailingBoat) return '[F] Exit boat';
  if (drivingCar) return tollPrompt?.label || '[E / F] Exit · [X] Paint · [H] Lights';
  if (nearBoat) return `[F] Board ${nearBoat.name}`;
  if (nearDoor) return nearDoor.out ? `[F] Enter ${nearDoor.d.n}` : `[F] Exit ${nearDoor.d.n}`;
  if (nearSpot) return nearSpot.label;
  if (nearPlane) return `[E / F] Pilot ${nearPlane.name}`;
  if (nearNpc) return `[E] Talk to ${npcDialogues[nearNpc.k].n}`;
  if (nearCar) return `[E / F] Drive ${nearCar.userData.T.label || 'Vehicle'}`;
  if (nearLandmark) return `Near ${nearLandmark}`;
  return null;
}
