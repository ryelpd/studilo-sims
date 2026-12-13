import React, { useMemo } from 'react';
import { buildPolyhedron } from '../../../geometry/solidGeometry';
import { computeSolidMetrics } from '../../../math/solidEngine';
import { useRuang } from '../../../store/RuangContext';
import { PolyhedronView } from '../PolyhedronView';
import { CurvedSolidView } from '../CurvedSolidView';
import { SpecialLines } from '../SpecialLines';

/**
 * Modul 1: Anatomi Bangun Ruang & Unsur Istimewa (7 Bangun Ruang).
 */
export const AnatomyScene: React.FC = () => {
  const {
    solid,
    baseSides,
    dims,
    piMode,
    renderMode,
    showFaces,
    showEdges,
    showVertices,
    showSpecial,
    showFaceDiag,
    showSpaceDiag,
    showDiagPlane,
    showHeight,
    showApothem,
    showRadius,
    showSlant,
    showGreatCircle,
  } = useRuang();

  const metrics = useMemo(
    () => computeSolidMetrics(solid, dims, baseSides, piMode),
    [solid, dims, baseSides, piMode],
  );

  const isPoly = solid === 'kubus' || solid === 'balok' || solid === 'prisma' || solid === 'limas';
  const polyData = useMemo(() => {
    if (!isPoly) return null;
    return buildPolyhedron(solid, dims, baseSides);
  }, [isPoly, solid, dims, baseSides]);

  return (
    <group>
      {isPoly && polyData ? (
        <PolyhedronView
          data={polyData}
          renderMode={renderMode}
          showFaces={showFaces}
          showEdges={showEdges}
          showVertices={showVertices}
          showFaceNumbers={showFaces}
        />
      ) : (
        <CurvedSolidView
          solid={solid as 'tabung' | 'kerucut' | 'bola'}
          rCm={dims.r}
          tCm={dims.t}
          renderMode={renderMode}
          showFaces={showFaces}
          showEdges={showEdges}
          showVertices={showVertices}
        />
      )}

      {showSpecial && (
        <SpecialLines
          solid={solid}
          dims={dims}
          baseSides={baseSides}
          metrics={metrics}
          showFaceDiag={showFaceDiag}
          showSpaceDiag={showSpaceDiag}
          showDiagPlane={showDiagPlane}
          showHeight={showHeight}
          showApothem={showApothem}
          showRadius={showRadius}
          showSlant={showSlant}
          showGreatCircle={showGreatCircle}
        />
      )}
    </group>
  );
};
