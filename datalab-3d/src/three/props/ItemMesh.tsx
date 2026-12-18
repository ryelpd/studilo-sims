import { itemModel } from "../items/model";
import { useItemMaterials } from "../items/materials";

/** One collectable thing (a fruit, a pencil, a ball …) with its full set of slot materials. */
export function ItemMesh({
  type,
  position,
  rotation,
  scale = 1,
  castShadow = true,
}: {
  type: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  castShadow?: boolean;
}) {
  const mats = useItemMaterials(type);
  return (
    <mesh
      geometry={itemModel(type)}
      material={mats}
      position={position}
      rotation={rotation}
      scale={scale}
      castShadow={castShadow}
      receiveShadow
    />
  );
}
