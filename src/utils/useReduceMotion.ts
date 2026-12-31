import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Ref con "Reducir movimiento" del sistema: las animaciones la consultan al arrancar. */
export function useReduceMotion() {
  const reducir = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        reducir.current = v;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      reducir.current = v;
    });
    return () => sub?.remove();
  }, []);
  return reducir;
}
