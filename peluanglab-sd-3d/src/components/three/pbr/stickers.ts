import { useTexture } from '@react-three/drei';
import type * as THREE from 'three';
import { assetUrl } from '../../../data/peluangData';

/** Decoded theme stickers (256² RGBA PNGs) ready to be drawn onto canvas textures. */
export function useStickerImages(paths: string[]): CanvasImageSource[] {
  const textures = useTexture(paths.map(assetUrl)) as THREE.Texture[];
  return textures.map((t) => t.image as CanvasImageSource);
}

export function preloadStickers(paths: string[]) {
  useTexture.preload(paths.map(assetUrl));
}
