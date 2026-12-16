import React from 'react';
import { CloudRain, CheckCircle2, AlertTriangle, Trees, Layers, Waves, Gauge } from 'lucide-react';
import { CLARIFICATION_CARDS, computeHumanImpact } from '../../science/hydrology';
import { impactStore, previewClarificationCard, useImpact } from '../../store/impactStore';
import { Chip, DockButton, Section, StatusBadge } from './ui';

export const ImpactNav: React.FC = () => {
  const subLab = useImpact((s) => s.subLab);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={subLab === '2a'} onClick={() => impactStore.set({ subLab: '2a' })}>
        2A. Ubah Lahan &amp; Hujan
      </Chip>
      <Chip active={subLab === '2b'} onClick={() => impactStore.set({ subLab: '2b' })}>
        2B. Papan Klarifikasi (10 Kegiatan)
      </Chip>
    </div>
  );
};

export const ImpactPanel: React.FC = () => {
  const subLab = useImpact((s) => s.subLab);
  const forestCover = useImpact((s) => s.forestCover);
  const surfaceType = useImpact((s) => s.surfaceType);
  const riverCleanliness = useImpact((s) => s.riverCleanliness);
  const groundwaterExtraction = useImpact((s) => s.groundwaterExtraction);
  const stormActive = useImpact((s) => s.stormActive);
  const activeCardId = useImpact((s) => s.activeCardId);
  const sortedCards = useImpact((s) => s.sortedCards);

  const metrics = computeHumanImpact({
    forestCover,
    surfaceType,
    riverCleanliness,
    groundwaterExtraction,
    stormActive,
  });

  const activeCard = CLARIFICATION_CARDS.find((c) => c.id === activeCardId);

  if (subLab === '2b') {
    const membantuCount = Object.values(sortedCards).filter((v) => v === 'membantu').length;
    const merusakCount = Object.values(sortedCards).filter((v) => v === 'merusak').length;

    return (
      <>
        <Section
          title="Papan Klarifikasi (Eksplorasi)"
          accent="#2e5797"
          right={
            <span className="text-[10.5px] font-bold text-slate-500">
              {membantuCount} Bantu · {merusakCount} Rusak
            </span>
          }
        >
          <p className="mb-2 text-[11px] leading-relaxed text-slate-600">
            Pilih kegiatan di bawah untuk mengelompokkan ke <strong>Membantu</strong> atau <strong>Merusak</strong> keseimbangan air, lalu amati dampaknya langsung di diorama 3D!
          </p>
          <div className="space-y-1.5">
            {CLARIFICATION_CARDS.map((card) => {
              const chosen = sortedCards[card.id];
              const isSelected = activeCardId === card.id;
              return (
                <div
                  key={card.id}
                  className={`rounded-xl border p-2 text-xs transition ${
                    isSelected ? 'border-sky-400 bg-sky-50/70' : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => previewClarificationCard(card.id)}
                    className="mb-1.5 block w-full text-left font-bold text-slate-800 hover:text-sky-800"
                  >
                    {card.title}
                  </button>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => previewClarificationCard(card.id, 'membantu')}
                      className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        chosen === 'membantu'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                    >
                      Membantu
                    </button>
                    <button
                      type="button"
                      onClick={() => previewClarificationCard(card.id, 'merusak')}
                      className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        chosen === 'merusak'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-800'
                      }`}
                    >
                      Merusak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>

        {activeCard && (
          <Section
            title="Pratinjau Ilmiah di Diorama"
            accent={activeCard.kind === 'membantu' ? '#16a34a' : '#dc2626'}
          >
            <div className="space-y-1.5 text-xs">
              <StatusBadge tone={activeCard.kind === 'membantu' ? 'good' : 'bad'}>
                {activeCard.kind === 'membantu' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Membantu Keseimbangan Air
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" /> Merusak Keseimbangan Air
                  </>
                )}
              </StatusBadge>
              <div className="text-[11px] font-bold text-slate-700">Tahap terdampak: {activeCard.stageAffected}</div>
              <p className="leading-relaxed text-slate-600">{activeCard.explanation}</p>
            </div>
          </Section>
        )}
      </>
    );
  }

  return (
    <>
      <Section title="Ubah 4 Kondisi Lahan (Klik 3D / Tombol)" accent="#2e5797">
        <div className="space-y-2 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-700">
              <Trees className="h-3.5 w-3.5 text-emerald-700" /> 1. Hutan Lereng
            </div>
            <div className="grid grid-cols-2 gap-1">
              <Chip active={forestCover === 'lebat'} color="#15803d" onClick={() => impactStore.set({ forestCover: 'lebat' })}>
                Hutan Lebat
              </Chip>
              <Chip active={forestCover === 'gundul'} color="#b45309" onClick={() => impactStore.set({ forestCover: 'gundul' })}>
                Lahan Gundul
              </Chip>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-700">
              <Layers className="h-3.5 w-3.5 text-sky-700" /> 2. Halaman &amp; Jalan
            </div>
            <div className="grid grid-cols-2 gap-1">
              <Chip active={surfaceType === 'berpori'} color="#0f766e" onClick={() => impactStore.set({ surfaceType: 'berpori' })}>
                Rumput &amp; Paving
              </Chip>
              <Chip active={surfaceType === 'beton_penuh'} color="#b91c1c" onClick={() => impactStore.set({ surfaceType: 'beton_penuh' })}>
                Beton Penuh
              </Chip>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-700">
              <Waves className="h-3.5 w-3.5 text-blue-700" /> 3. Aliran Sungai
            </div>
            <div className="grid grid-cols-2 gap-1">
              <Chip active={riverCleanliness === 'bersih'} color="#0284c7" onClick={() => impactStore.set({ riverCleanliness: 'bersih' })}>
                Sungai Bersih
              </Chip>
              <Chip
                active={riverCleanliness === 'penuh_sampah'}
                color="#92400e"
                onClick={() => impactStore.set({ riverCleanliness: 'penuh_sampah' })}
              >
                Penuh Sampah
              </Chip>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-700">
              <Gauge className="h-3.5 w-3.5 text-indigo-700" /> 4. Pompa Air Tanah
            </div>
            <div className="grid grid-cols-2 gap-1">
              <Chip
                active={groundwaterExtraction === 'wajar'}
                color="#2563eb"
                onClick={() => impactStore.set({ groundwaterExtraction: 'wajar' })}
              >
                Pemakaian Wajar
              </Chip>
              <Chip
                active={groundwaterExtraction === 'berlebih'}
                color="#dc2626"
                onClick={() => impactStore.set({ groundwaterExtraction: 'berlebih' })}
              >
                Pompa Berlebih
              </Chip>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Gauge Keseimbangan Air" accent="#0f766e">
        <div className="space-y-2.5 text-xs">
          <StatusBadge tone={metrics.balanceTone}>{metrics.balanceTitle}</StatusBadge>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-emerald-800">Air Meresap (Infiltrasi)</span>
              <span className="font-mono-tech text-emerald-900">{metrics.infiltrationRatePct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-emerald-600 transition-all" style={{ width: `${metrics.infiltrationRatePct}%` }} />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-amber-800">Aliran Permukaan (Runoff)</span>
              <span className="font-mono-tech text-amber-900">{metrics.surfaceRunoffPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${metrics.surfaceRunoffPct}%` }} />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span className="text-sky-800">Cadangan Air Tanah (Akuifer)</span>
              <span className="font-mono-tech text-sky-900">{metrics.aquiferLevelPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-sky-600 transition-all" style={{ width: `${metrics.aquiferLevelPct}%` }} />
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-600">{metrics.explanation}</p>
        </div>
      </Section>
    </>
  );
};

export const ImpactDock: React.FC = () => {
  const stormActive = useImpact((s) => s.stormActive);
  return (
    <>
      <DockButton primary onClick={() => impactStore.set({ stormActive: !stormActive })}>
        <CloudRain className="h-4 w-4" />
        <span>{stormActive ? 'Hentikan Hujan Deras' : 'Turunkan Hujan Deras'}</span>
      </DockButton>
      <DockButton
        onClick={() =>
          impactStore.set({
            forestCover: 'lebat',
            surfaceType: 'berpori',
            riverCleanliness: 'bersih',
            groundwaterExtraction: 'wajar',
            stormActive: false,
          })
        }
      >
        Kondisi Lestari
      </DockButton>
      <DockButton
        onClick={() =>
          impactStore.set({
            forestCover: 'gundul',
            surfaceType: 'beton_penuh',
            riverCleanliness: 'penuh_sampah',
            groundwaterExtraction: 'berlebih',
            stormActive: true,
          })
        }
      >
        Uji Lingkungan Rusak
      </DockButton>
    </>
  );
};
