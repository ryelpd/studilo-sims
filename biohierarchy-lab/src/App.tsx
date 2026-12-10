import React from 'react';
import { LabProvider, useLab } from './store/LabContext';
import { FloatingHud } from './components/hud/FloatingHud';
import { CellModule } from './components/modules/CellModule';
import { HistologyModule } from './components/modules/HistologyModule';
import { OrganSystemModule } from './components/modules/OrganSystemModule';
import { HierarchyModule } from './components/modules/HierarchyModule';
import { GlossaryDrawer } from './components/modals/GlossaryDrawer';
import { LabReportModal } from './components/modals/LabReportModal';

const LabStage: React.FC = () => {
  const { activeModule } = useLab();

  return (
    <>
      <div className="no-print relative w-screen h-screen overflow-hidden">
        {activeModule === 'cell' && <CellModule />}
        {activeModule === 'tissue' && <HistologyModule />}
        {activeModule === 'organ' && <OrganSystemModule />}
        {activeModule === 'hierarchy' && <HierarchyModule />}

        <FloatingHud />
      </div>

      <GlossaryDrawer />
      <LabReportModal />
    </>
  );
};

export function App() {
  return (
    <LabProvider>
      <LabStage />
    </LabProvider>
  );
}

export default App;
