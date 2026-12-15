import { useEffect } from 'react';

export function useKeyboardControls(gameManager) {
  useEffect(() => {
    const onKeyDown = (e) => gameManager.handleKeyDown(e);
    const onKeyUp = (e) => gameManager.handleKeyUp(e);
    const onMouseMove = (e) => {
      if (document.pointerLockElement) {
        gameManager.cameraSystem.rotateFromMouse(e.movementX, e.movementY);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [gameManager]);
}
