import { WARDROBE_CATALOG } from '@/game/data/characters/wardrobeData';

export function applyOutfitToRig(rig, outfit) {
  if (!rig || !outfit) return;
  const jacketOpt = WARDROBE_CATALOG.Jacket.options[outfit.j] || WARDROBE_CATALOG.Jacket.options[0];
  const jeansOpt = WARDROBE_CATALOG.Jeans.options[outfit.p] || WARDROBE_CATALOG.Jeans.options[0];
  const shoeOpt = WARDROBE_CATALOG.Shoes.options[outfit.s] || WARDROBE_CATALOG.Shoes.options[0];
  const hairOpt = WARDROBE_CATALOG.Hair.options[outfit.h] || WARDROBE_CATALOG.Hair.options[0];
  const beardOpt = WARDROBE_CATALOG.Beard.options[outfit.b] || WARDROBE_CATALOG.Beard.options[0];
  const accIdx = outfit.a || 0;

  rig.materials.jacket.color.setHex(jacketOpt.color);
  rig.materials.jeans.color.setHex(jeansOpt.color);
  rig.materials.shoe.color.setHex(shoeOpt.color);
  rig.hair.scale.set(hairOpt.scale[0], hairOpt.scale[1], hairOpt.scale[2]);
  rig.beard.visible = beardOpt.scale > 0;
  if (beardOpt.scale > 0) {
    rig.beard.scale.setScalar(beardOpt.scale);
  }
  if (rig.shades) rig.shades.visible = accIdx === 1;
  if (rig.watch) rig.watch.visible = accIdx === 2;
}

export function animatePlayerRig(rig, player, { sitting, swimming, visible, drivingCar = null }) {
  if (!rig) return;
  rig.group.visible = visible;
  if (!visible) return;

  const isRidingBike = drivingCar?.userData?.T?.category === 'bike';
  if (isRidingBike) {
    const bikeType = drivingCar.userData.type;
    const isScooter = bikeType === 'scooter';
    const isSport = bikeType === 'sportbike';
    const saddleY = isScooter ? 0.14 : 0.16;
    const saddleBack = isScooter ? -0.3 : -0.25;
    const h = drivingCar.userData.h;

    // Anchor Arjun onto the bike saddle, aligned with bike yaw, pitch & turn lean
    rig.group.position.set(
      drivingCar.position.x + Math.sin(h) * saddleBack,
      drivingCar.position.y + saddleY,
      drivingCar.position.z + Math.cos(h) * saddleBack
    );
    rig.group.rotation.order = 'YXZ';
    rig.group.rotation.set(drivingCar.rotation.x, h, drivingCar.rotation.z);

    // Realistic motorcycle/scooter riding pose: hands on handlebars, feet on pegs
    rig.torso.scale.y = 1;
    rig.torso.rotation.x = isSport ? 0.34 : isScooter ? 0.1 : 0.22;
    rig.lA.rotation.x = isSport ? -1.05 : -0.88;
    rig.rA.rotation.x = isSport ? -1.05 : -0.88;
    rig.lA.rotation.z = 0.12;
    rig.rA.rotation.z = -0.12;
    if (rig.lElbow && rig.rElbow) {
      rig.lElbow.rotation.x = -0.28;
      rig.rElbow.rotation.x = -0.28;
    }

    rig.lL.rotation.x = isScooter ? -1.15 : -0.62;
    rig.rL.rotation.x = isScooter ? -1.15 : -0.62;
    rig.lL.rotation.z = isScooter ? 0.08 : 0.22;
    rig.rL.rotation.z = isScooter ? -0.08 : -0.22;
    if (rig.lKnee && rig.rKnee) {
      rig.lKnee.rotation.x = isScooter ? 1.25 : 1.1;
      rig.rKnee.rotation.x = isScooter ? 1.25 : 1.1;
    }
    return;
  }

  // Reset bike-specific joint angles when walking/standing
  rig.group.rotation.z = 0;
  rig.lA.rotation.z = 0;
  rig.rA.rotation.z = 0;
  rig.lL.rotation.z = 0;
  rig.rL.rotation.z = 0;

  rig.group.position.set(player.x, player.y, player.z);
  rig.group.rotation.y = player.face;

  const isMoving = player.moving > 0;
  const isSprint = player.moving > 1.2;
  const swing = Math.sin(player.walk) * (isSprint ? 0.78 : 0.55) * (isMoving ? 1 : 0);

  // Articulated hip + knee + shoulder + elbow gait
  rig.lL.rotation.x = swing;
  rig.rL.rotation.x = -swing;
  if (rig.lKnee && rig.rKnee) {
    rig.lKnee.rotation.x = isMoving ? Math.max(0, -Math.cos(player.walk)) * (isSprint ? 0.75 : 0.5) : 0;
    rig.rKnee.rotation.x = isMoving ? Math.max(0, Math.cos(player.walk)) * (isSprint ? 0.75 : 0.5) : 0;
  }

  rig.lA.rotation.x = -swing * 0.8;
  rig.rA.rotation.x = swing * 0.8;
  if (rig.lElbow && rig.rElbow) {
    rig.lElbow.rotation.x = isMoving ? -0.35 - Math.max(0, swing) * 0.3 : -0.12;
    rig.rElbow.rotation.x = isMoving ? -0.35 - Math.max(0, -swing) * 0.3 : -0.12;
  }

  const idle = Math.sin(performance.now() / 700) * 0.015;
  rig.torso.scale.y = 1 + idle;
  rig.torso.rotation.x = isSprint ? 0.14 : isMoving ? 0.05 : 0;

  if (player.y > 0.05 && !sitting && !swimming) {
    rig.lL.rotation.x = -0.45;
    rig.rL.rotation.x = 0.25;
    if (rig.lKnee && rig.rKnee) {
      rig.lKnee.rotation.x = 0.55;
      rig.rKnee.rotation.x = 0.2;
    }
  }

  if (sitting) {
    if (sitting.lie) {
      rig.group.rotation.x = -Math.PI / 2;
      rig.group.position.y = sitting.y + 0.15;
      rig.lL.rotation.x = 0;
      rig.rL.rotation.x = 0;
      if (rig.lKnee && rig.rKnee) rig.lKnee.rotation.x = rig.rKnee.rotation.x = 0;
    } else {
      rig.group.rotation.x = 0;
      rig.group.position.y = sitting.y - 0.85;
      rig.lL.rotation.x = -1.45;
      rig.rL.rotation.x = -1.45;
      if (rig.lKnee && rig.rKnee) rig.lKnee.rotation.x = rig.rKnee.rotation.x = 1.4;
    }
  } else if (swimming) {
    rig.group.rotation.x = 1.2;
    rig.group.position.y = -0.1;
  } else {
    rig.group.rotation.x = 0;
  }
}
