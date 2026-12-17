import React from 'react';
import { RatioProvider, useRatio } from './store/RatioContext';
import { SceneViewport } from './components/three/SceneViewport';
import { CompareTrayScene } from './components/three/scenes/CompareTrayScene';
import { BeakerCafeScene } from './components/three/scenes/BeakerCafeScene';
import { UnitRateScene } from './components/three/scenes/UnitRateScene';
import { ProportionStudioScene } from './components/three/scenes/ProportionStudioScene';
import { RatioHud } from './components/hud/RatioHud';

const RasioStage: React.FC = () => {
  const { activeModule } = useRatio();

  return (
    <div className="no-print relative w-screen h-screen overflow-hidden">
      <SceneViewport>
        {activeModule === 'compare' && <CompareTrayScene />}
        {activeModule === 'cafe' && <BeakerCafeScene />}
        {activeModule === 'unitrate' && <UnitRateScene />}
        {activeModule === 'proportion' && <ProportionStudioScene />}
      </SceneViewport>

      {/* Paper grain over the 3D view, under the HUD (OptikaLab style) */}
      <div className="paper-overlay" />
      <RatioHud />
    </div>
  );
};

export function App() {
  return (
    <RatioProvider>
      <RasioStage />
    </RatioProvider>
  );
}

export default App;
