import { createContext, useContext } from "react";

/**
 * Effective render quality inside the canvas: the HUD's "High PBR" choice, dropped to
 * balanced automatically when the device cannot hold the frame rate.
 */
export const HighQualityContext = createContext(true);

export function useHighQuality() {
  return useContext(HighQualityContext);
}
