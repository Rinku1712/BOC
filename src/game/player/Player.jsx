import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * Player R3F bridge component.
 * Registers Arjun's Three.js controller inside the shared GameManager.
 */
export function Player({ gameManager }) {
  const { scene } = useThree();

  useEffect(() => {
    if (gameManager) {
      gameManager.attachPlayer(scene);
    }
  }, [gameManager, scene]);

  return null;
}
