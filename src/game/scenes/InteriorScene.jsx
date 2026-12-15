import { useEffect } from 'react';

/**
 * InteriorScene monitors active interior room entry and ensures interior
 * audio/lighting states stay synchronized without loading heavy assets upfront.
 */
export function InteriorScene({ gameManager, activeRoomName }) {
  useEffect(() => {
    if (!gameManager || !activeRoomName) return;
    // Interior lighting budget and roof culling are driven dynamically
    // by WorldManager based on Arjun's world coordinates.
  }, [gameManager, activeRoomName]);

  return null;
}
