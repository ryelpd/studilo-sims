import React from 'react';
import { ArrowDownToLine, ChevronLeft, ChevronRight, Columns2, Eye, Layers, Mountain, Play, RotateCcw, RotateCw, ScanEye, TrendingDown } from 'lucide-react';
import { Chip, DockButton, Note, Section, SpeakButton } from '../ui';
import { StickerImg } from '../../kit/sticker';
import { SOLID, SOLIDS, type SolidId, type StickerId } from '../../../math/solids';
import { ITEMS, OUTCOME_LABEL, PAIRS, STACK_LABEL, compareRows, isSolid, itemName, pairIndexOf, pairSentence, type ItemId } from '../../../math/banding';
import { setBanding, useBanding, type BandingLab } from '../../../store/bandingStore';
import { setPair, setView, stepPair, release, ulangi, setAngle, placeOnBoard, stackPiece } from '../../scenes/banding/actions';
import { sayText } from '../../../math/speech';

/* ============================================================================
 * Modul 2 HUD: sub-lab chips (nav), inspector (pairs, free choice, the 2D vs
 * 3D comparison table; board results with everyday stickers; tower results)
 * and the dock (2A: pair ‹ ›, Lihat dari Samping / Atas, Putar; 2B:
 * Lepaskan!, Ulangi, Landai / Curam, Uji Tumpuk).
 * ========================================================================== */

const LABS: Array<{ id: BandingLab; label: string; icon: React.ReactNode }> = [
  { id: 'meja', label: '2A. Meja Banding', icon: <Columns2 className="h-4 w-4" /> },
  { id: 'gelinding', label: '2B. Papan Uji Gelinding', icon: <TrendingDown className="h-4 w-4" /> },
];

export const BandingNav: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {LABS.map((l) => (
        <Chip key={l.id} active={lab === l.id} onClick={() => setBanding({ lab: l.id })}>
          {l.icon}
          {l.label}
        </Chip>
      ))}
    </div>
  );
};

const Sep: React.FC = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />;

const Dot: React.FC<{ id: ItemId }> = ({ id }) => {
  const c = isSolid(id) ? SOLID[id].color : undefined;
  return isSolid(id) ? (
    <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/15" style={{ background: c, boxShadow: 'inset -2px -2px 0 rgba(0,0,0,0.15)' }} />
  ) : (
    <span className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-dashed border-slate-500 bg-white" />
  );
};

/* ------------------------------------------------------------------ 2A */

const PairChips: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const cur = pairIndexOf(left, right);
  return (
    <div className="space-y-2">
      <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">2D vs 3D</div>
      <div className="grid grid-cols-2 gap-1.5">
        {PAIRS.map((p, i) =>
          p.kind === '2d3d' ? (
            <Chip key={i} active={cur === i} onClick={() => setPair(p.left, p.right)} className="!justify-start !px-2 text-[13px] leading-tight">
              {itemName(p.left)} vs {itemName(p.right)}
            </Chip>
          ) : null,
        )}
      </div>
      <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Sesama 3D</div>
      <div className="grid grid-cols-2 gap-1.5">
        {PAIRS.map((p, i) =>
          p.kind === '3d3d' ? (
            <Chip key={i} active={cur === i} onClick={() => setPair(p.left, p.right)} className="!justify-start !px-2 text-[13px] leading-tight">
              {itemName(p.left)} vs {itemName(p.right)}
            </Chip>
          ) : null,
        )}
      </div>
    </div>
  );
};

const FreePick: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const row = (side: 0 | 1) => (
    <div>
      <div className="mb-1 text-[12px] font-bold uppercase tracking-wide" style={{ color: side ? '#db2777' : '#0284c7' }}>
        {side ? 'Kanan' : 'Kiri'}
      </div>
      <div className="flex flex-wrap gap-1">
        {ITEMS.map((id) => {
          const on = (side ? right : left) === id;
          return (
            <Chip key={id} active={on} color={side ? '#db2777' : '#0284c7'} onClick={() => (side ? setPair(left, id) : setPair(id, right))} className="!min-w-0 !gap-1 !px-2 text-[12.5px]">
              <Dot id={id} />
              {itemName(id)}
            </Chip>
          );
        })}
      </div>
    </div>
  );
  return (
    <div className="space-y-2">
      {row(0)}
      {row(1)}
      <div className="flex items-center gap-2 text-[12px] text-slate-500">
        <span className="h-3 w-3 rounded-[2px] border border-dashed border-slate-500" /> datar
        <span className="ml-2 h-3 w-3 rounded-[3px] bg-sky-400" /> ruang
      </div>
    </div>
  );
};

const CompareTable: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const rows = compareRows(left, right);
  return (
    <table className="w-full table-fixed border-collapse text-[13px]">
      <thead>
        <tr>
          <th className="w-[26%]" />
          <th className="rounded-t-md bg-sky-50 px-1 py-1.5 text-left text-[14px] font-extrabold text-sky-700">{itemName(left)}</th>
          <th className="rounded-t-md bg-pink-50 px-1 py-1.5 text-left text-[14px] font-extrabold text-pink-700">{itemName(right)}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-t border-slate-100 align-top">
            <td className="py-1.5 pr-1 text-[12px] font-bold text-slate-500">{r.label}</td>
            <td className={`px-1 py-1.5 leading-snug ${r.differ ? 'font-bold text-slate-900' : 'text-slate-600'}`}>{r.left.text}</td>
            <td className={`px-1 py-1.5 leading-snug ${r.differ ? 'font-bold text-slate-900' : 'text-slate-600'}`}>{r.right.text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const MejaPanel: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const both3 = isSolid(left) && isSolid(right);
  const mixed = isSolid(left) !== isSolid(right);
  return (
    <div className="space-y-3">
      <Section title="Tabel Banding" right={<SpeakButton text={pairSentence(left, right)} label="Dengar" />}>
        <CompareTable />
      </Section>
      <Section title="Pilih Pasangan">
        <PairChips />
      </Section>
      <Section title="Bebas Pilih">
        <FreePick />
      </Section>
      <Note>
        {mixed ? (
          <>
            <b>Bangun datar</b> tipis seperti kertas, hanya punya panjang dan lebar. <b>Bangun ruang</b> punya tebal dan berisi. Tekan <b>Lihat dari Samping</b>: kertasnya hampir hilang!
          </>
        ) : both3 ? (
          <>Keduanya bangun ruang. Bandingkan sisinya, rusuknya, dan titik sudut atau titik puncaknya.</>
        ) : (
          <>Keduanya bangun datar. Bandingkan sisi dan sudutnya.</>
        )}
      </Note>
    </div>
  );
};

/* ------------------------------------------------------------------ 2B */

const ROLL_THINGS: StickerId[] = ['bola_sepak', 'kaleng', 'jeruk', 'kelereng'];
const STILL_THINGS: StickerId[] = ['dadu', 'kotak_susu', 'buku', 'tenda', 'piramida'];
const THING_NAME: Partial<Record<StickerId, string>> = { bola_sepak: 'Bola sepak', kaleng: 'Kaleng', jeruk: 'Jeruk', kelereng: 'Kelereng', dadu: 'Dadu', kotak_susu: 'Kotak susu', buku: 'Buku', tenda: 'Tenda', piramida: 'Piramida' };

const ThingRow: React.FC<{ ids: StickerId[] }> = ({ ids }) => (
  <div className="flex flex-wrap gap-1.5">
    {ids.map((id) => (
      <div key={id} className="flex w-[64px] flex-col items-center">
        <StickerImg id={id} className="h-12 w-12" />
        <span className="text-center text-[11.5px] font-semibold leading-tight text-slate-700">{THING_NAME[id]}</span>
      </div>
    ))}
  </div>
);

const SolidPick: React.FC<{ onPick: (id: SolidId) => void }> = ({ onPick }) => (
  <div className="grid grid-cols-3 gap-1.5">
    {SOLIDS.map((id) => (
      <Chip key={id} onClick={() => onPick(id)} className="!gap-1 !px-1.5 text-[12.5px] leading-tight">
        <Dot id={id} />
        {SOLID[id].name}
      </Chip>
    ))}
  </div>
);

const OUT_TONE: Record<string, string> = { menggelinding: 'text-orange-600', melingkar: 'text-amber-600', meluncur: 'text-blue-600', diam: 'text-green-600', tumpuk: 'text-green-600', puncak: 'text-violet-600', jatuh: 'text-orange-600' };

const GelindingPanel: React.FC = () => {
  const log = useBanding((s) => s.log);
  const zone = useBanding((s) => s.zone);
  const stackLog = useBanding((s) => s.stackLog);
  if (zone === 'tumpuk')
    return (
      <div className="space-y-3">
        <Section title="Letakkan di Menara">
          <SolidPick onPick={stackPiece} />
        </Section>
        <Section title="Hasil Uji Tumpuk">
          {stackLog.length === 0 ? (
            <p className="text-[13px] text-slate-500">Belum ada. Coba tumpuk kubus, lalu taruh bola di atasnya.</p>
          ) : (
            <ul className="space-y-1">
              {stackLog.map((r, i) => (
                <li key={i} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1 text-[13.5px]">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Dot id={r.id} />
                    {SOLID[r.id].name}
                  </span>
                  <span className={`font-bold ${OUT_TONE[r.result] ?? 'text-orange-600'}`}>{STACK_LABEL[r.result]}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Note>
          Bangun yang punya <b>sisi datar</b> (kubus, balok, tabung berdiri) mudah <b>ditumpuk</b>. Bola hanya punya sisi lengkung, jadi menggelinding jatuh. Kerucut dan limas hanya bisa jadi puncak menara.
        </Note>
      </div>
    );
  return (
    <div className="space-y-3">
      <Section title="Letakkan di Papan">
        <SolidPick onPick={(id) => placeOnBoard(id)} />
      </Section>
      <Section title="Hasil Uji Gelinding">
        {log.length === 0 ? (
          <p className="text-[13px] text-slate-500">Belum ada. Letakkan bangun, lalu tekan Lepaskan!</p>
        ) : (
          <ul className="space-y-1">
            {log.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1 text-[13.5px]">
                <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Dot id={r.id} />
                  {SOLID[r.id].name}
                  <span className="text-[11.5px] font-normal text-slate-500">({r.angle})</span>
                </span>
                <span className={`font-bold ${OUT_TONE[r.outcome]}`}>{OUTCOME_LABEL[r.outcome]}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Benda di Sekitar Kita">
        <div className="mb-1 text-[12.5px] font-bold text-orange-600">Bisa menggelinding (ada sisi lengkung)</div>
        <ThingRow ids={ROLL_THINGS} />
        <div className="mb-1 mt-2 text-[12.5px] font-bold text-blue-600">Tidak menggelinding (hanya sisi datar)</div>
        <ThingRow ids={STILL_THINGS} />
      </Section>
      <Note>
        Bangun yang punya <b>sisi lengkung</b> (bola, tabung, kerucut) <b>menggelinding</b>. Kubus, balok, dan limas hanya punya <b>sisi datar</b>: di papan landai mereka diam, di papan curam mereka meluncur.
      </Note>
    </div>
  );
};

export const BandingPanel: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return lab === 'meja' ? <MejaPanel /> : <GelindingPanel />;
};

/* ------------------------------------------------------------------ dock */

const MejaDock: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const view = useBanding((s) => s.view);
  const spin = useBanding((s) => s.spin);
  const cur = pairIndexOf(left, right);
  return (
    <>
      <DockButton onClick={() => stepPair(-1)} title="Pasangan sebelumnya">
        <ChevronLeft className="h-5 w-5" />
      </DockButton>
      <span className="min-w-[9.5rem] px-1 text-center text-[14px] font-extrabold leading-tight text-slate-800">
        {itemName(left)} vs {itemName(right)}
        <span className="block text-[11.5px] font-semibold text-slate-500">{cur >= 0 ? `Pasangan ${cur + 1} dari ${PAIRS.length}` : 'Pilihan bebas'}</span>
      </span>
      <DockButton onClick={() => stepPair(1)} title="Pasangan berikutnya">
        <ChevronRight className="h-5 w-5" />
      </DockButton>
      <Sep />
      <DockButton primary={view !== 'samping'} active={view === 'samping'} onClick={() => setView('samping')} title="Kamera turun setinggi meja">
        <Eye className="h-4 w-4" />
        {view === 'samping' ? 'Lihat dari Depan' : 'Lihat dari Samping'}
      </DockButton>
      <DockButton active={view === 'atas'} onClick={() => setView('atas')} title="Kamera melihat dari atas">
        <ScanEye className="h-4 w-4" />
        {view === 'atas' ? 'Lihat dari Depan' : 'Lihat dari Atas'}
      </DockButton>
      <DockButton
        active={spin}
        onClick={() => {
          setBanding({ spin: !spin });
          if (!spin) sayText('Kedua panggung berputar.');
        }}
        title="Putar kedua panggung"
      >
        <RotateCw className="h-4 w-4" />
        Putar
      </DockButton>
    </>
  );
};

const GelindingDock: React.FC = () => {
  const zone = useBanding((s) => s.zone);
  const angle = useBanding((s) => s.angle);
  const releasedAt = useBanding((s) => s.releasedAt);
  const slots = useBanding((s) => s.slots);
  if (zone === 'tumpuk')
    return (
      <>
        <DockButton onClick={ulangi} title="Bongkar menara">
          <RotateCcw className="h-4 w-4" />
          Ulangi
        </DockButton>
        <Sep />
        <DockButton onClick={() => setBanding({ zone: 'papan' })} title="Kembali ke papan miring">
          <TrendingDown className="h-4 w-4" />
          Papan Miring
        </DockButton>
        <DockButton active onClick={() => setBanding({ zone: 'tumpuk' })} title="Uji Tumpuk">
          <Layers className="h-4 w-4" />
          Uji Tumpuk
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton primary disabled={!!releasedAt || !slots.some(Boolean)} onClick={release} title="Lepaskan bangun di papan">
        <Play className="h-4 w-4" />
        Lepaskan!
      </DockButton>
      <DockButton onClick={ulangi} disabled={!releasedAt} title="Kembalikan ke atas papan">
        <RotateCcw className="h-4 w-4" />
        Ulangi
      </DockButton>
      <Sep />
      <DockButton active={angle === 'landai'} onClick={() => setAngle('landai')} title="Papan sedikit miring">
        <ArrowDownToLine className="h-4 w-4 -rotate-45" />
        Landai
      </DockButton>
      <DockButton active={angle === 'curam'} onClick={() => setAngle('curam')} title="Papan sangat miring">
        <Mountain className="h-4 w-4" />
        Curam
      </DockButton>
      <Sep />
      <DockButton
        onClick={() => {
          setBanding({ zone: 'tumpuk' });
          sayText('Uji Tumpuk. Bangun mana yang bisa ditumpuk menjadi menara?');
        }}
        title="Coba menumpuk bangun ruang"
      >
        <Layers className="h-4 w-4" />
        Uji Tumpuk
      </DockButton>
    </>
  );
};

export const BandingDock: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return lab === 'meja' ? <MejaDock /> : <GelindingDock />;
};

