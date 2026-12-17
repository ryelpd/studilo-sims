import { createContext, useContext } from 'react';

/**
 * Effective render quality inside the canvas: the HUD's High/Balanced choice,
 * dropped to balanced automatically when the device can't hold the frame rate.
 * Balanced swaps refraction (transmission) for cheaper opaque/transparent looks.
 */
export const HighQualityContext = createContext(true);

export function useHighQuality() {
  return useContext(HighQualityContext);
}
