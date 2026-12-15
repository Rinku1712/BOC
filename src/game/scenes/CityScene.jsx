import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export function CityScene({ gameManager }) {
  const { scene, camera, gl } = useThree();

  useEffect(() => {
    gameManager.attachScene({ scene, camera, gl });
  }, [gameManager, scene, camera, gl]);

  useFrame((_, delta) => {
    gameManager.tick(delta);
  });

  return null;
}
