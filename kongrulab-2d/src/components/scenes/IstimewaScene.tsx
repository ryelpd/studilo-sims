import React, { useEffect, useRef } from 'react';
import { QuadKind } from '../../math/geom';
import { DefKey, transitionMessage } from '../../math/istimewa';
import { getGeo } from '../../store/geoStore';
import { announce, frameActive, stopAnim, useActiveShape, useIstimewa } from '../../store/istimewaStore';
import { PlaneCanvas, usePlane } from '../canvas/PlaneCanvas';
import { AnimBanner, AnnounceBanner } from '../hud/istimewa/Banners';
import { CompareMatrix } from '../hud/istimewa/CompareMatrix';
import { HierarchyTree } from '../hud/istimewa/HierarchyTree';
import { ShapeLayer } from './istimewa/ShapeLayer';
import { SymmetryAnim, animModel, animStatus, useElapsed } from './istimewa/SymmetryAnim';

/* ============================================================================
 * Modul 4 — Eksplorasi Ciri & Hierarki Segi Empat Istimewa (canvas).
 * ========================================================================== */

/** HTML layer: banners + hierarchy tree / comparison matrix cards. */
const Overlay: React.FC<{ active: DefKey; detected: QuadKind; status: ReturnType<typeof animStatus> | null }> = ({
  active,
  detected,
  status,
}) => {
  const map = usePlane();
  const overlay = useIstimewa((s) => s.overlay);
  return (
    <>
      {overlay === 'pohon' && <HierarchyTree active={active} detected={detected} freeW={map.freeW} h={map.h} />}
      {overlay === 'banding' && <CompareMatrix freeW={map.freeW} h={map.h} />}
      {status ? <AnimBanner freeW={map.freeW} {...status} /> : <AnnounceBanner freeW={map.freeW} />}
    </>
  );
};

export const IstimewaScene: React.FC = () => {
  const cur = useActiveShape();
  const anim = useIstimewa((s) => s.anim);
  const probes = useIstimewa((s) => s.probes);
  const runAnim = anim && anim.key === cur.key ? anim : null;
  const elapsed = useElapsed(runAnim ? runAnim.start : null);
  const model = runAnim ? animModel(runAnim.kind, cur.pts, cur.props, elapsed) : null;
  const status = model ? animStatus(model, cur.props) : null;

  // frame the shape when the module opens
  useEffect(() => {
    frameActive();
  }, []);

  // auto-stop a finished animation after showing its summary
  useEffect(() => {
    if (model && elapsed > model.total + 3.5) stopAnim();
  }, [model, elapsed]);

  // announce kind changes caused by dragging (e.g. jajar genjang → persegi panjang)
  const last = useRef<{ key: DefKey; kind: QuadKind } | null>(null);
  useEffect(() => {
    const prev = last.current;
    if (prev && prev.key === cur.key && prev.kind !== cur.props.kind && getGeo().dragging) {
      announce(transitionMessage(prev.kind, cur.props.kind));
    }
    last.current = { key: cur.key, kind: cur.props.kind };
  }, [cur.key, cur.props.kind]);

  return (
    <PlaneCanvas overlay={<Overlay active={cur.key} detected={cur.props.kind} status={status} />}>
      {model ? <SymmetryAnim pts={cur.pts} m={model} /> : <ShapeLayer k={cur.key} pts={cur.pts} props={cur.props} probes={probes} />}
    </PlaneCanvas>
  );
};
