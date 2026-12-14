import React from 'react';
import { ClipboardPlus, FileJson, Flame, Hammer, Image, Magnet, MoveRight, Power, RefreshCw, RotateCw, Scissors, Shuffle, Wind, Zap } from 'lucide-react';
import { Chip, DockButton, FactorSlider, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import { downloadCanvasPng } from '../../../store/dataLog';
import { setUi, useUi } from '../../../store/uiStore';
import {
  cutMore,
  getKutub,
  logMagnetState,
  logProbe,
  m1Snapshot,
  placeTo,
  resetDomains,
  resetMagnets,
  rotateMagnet,
  setKutub,
  setMagnetKind,
  setMethod,
  setSub,
  useKutub,
  useKutubLive,
  type KutubSub,
  type Mode1A,
} from '../../../store/kutubStore';
import {
  BAR_MATERIALS,
  CLASS_INFO,
  CURIE_C,
  MATERIALS,
  MATERIAL_IDS,
  METHOD_INFO,
  PLACES,
  WEAK_EXAGGERATION,
  barPoles,
  clipsHeld,
  declinationWord,
  dipoleTilt,
  fmt,
  probe,
  type BarMaterial,
  type MagClass,
  type Method,
  type PoleLabel,
} from '../../../science/kutub';

const TABS: Array<{ id: KutubSub; label: string }> = [
  { id: '1a', label: '1A · Sifat Kutub' },
  { id: '1b', label: '1B · Membuat Magnet' },
  { id: '1c', label: '1C · Kemagnetan Bumi' },
];

const MODES: Array<{ id: Mode1A; label: string }> = [
  { id: 'interaksi', label: 'Interaksi Kutub' },
  { id: 'gantung', label: 'Magnet Gantung' },
  { id: 'potong', label: 'Potong Magnet' },
  { id: 'bahan', label: 'Uji Bahan' },
];

const MAKE: Method[] = ['gosok', 'induksi', 'dc'];
const REMOVE: Method[] = ['pukul', 'panas', 'ac'];
const METHOD_SHORT: Record<Method, string> = { gosok: 'Gosok', induksi: 'Induksi', dc: 'Listrik DC', pukul: 'Pukul', panas: 'Panaskan', ac: 'Arus AC' };

const N_COL = '#D7263D';
const S_COL = '#1D4ED8';
const poleCol = (p: PoleLabel) => (p === 'U' ? N_COL : p === 'S' ? S_COL : '#64748b');

/* -------------------------------------------------------------------- nav --- */

export const KutubNav: React.FC = () => {
  const sub = useKutub((s) => s.sub);
  const mode = useKutub((s) => s.mode);
  const material = useKutub((s) => s.material);
  const place = useKutub((s) => s.place);
  return (
    <SubTabs tabs={TABS} value={sub} onChange={setSub}>
      {sub === '1a' &&
        MODES.map((m) => (
          <Chip key={m.id} active={mode === m.id} color="#0f172a" onClick={() => setKutub({ mode: m.id, selected: null })}>
            {m.label}
          </Chip>
        ))}
      {sub === '1b' &&
        (Object.keys(BAR_MATERIALS) as BarMaterial[]).map((m) => (
          <Chip key={m} active={material === m} color="#0f172a" onClick={() => setKutub({ material: m })} title={BAR_MATERIALS[m].note}>
            {BAR_MATERIALS[m].name}
          </Chip>
        ))}
      {sub === '1c' &&
        PLACES.map((p) => (
          <Chip key={p.id} active={place === p.id} color="#be123c" onClick={() => placeTo(p.id)} title={p.note}>
            {p.name}
          </Chip>
        ))}
    </SubTabs>
  );
};

/* ------------------------------------------------------------------ panel --- */

const Stat: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div className="rounded-xl bg-slate-50 px-1 py-1.5 text-center">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-bold tabular-nums" style={{ color: color ?? '#0f172a' }}>
      {value}
    </div>
  </div>
);

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-[11px] leading-snug text-slate-600">{children}</p>;

const OverlayHint: React.FC<{ what: string }> = ({ what }) => {
  const on = useUi((s) => s.fieldLines);
  if (on) return null;
  return <p className="mt-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] text-sky-800">Nyalakan tombol “Garis Gaya (B)” di kanan atas untuk melihat {what}.</p>;
};

const XrayHint: React.FC = () => {
  const on = useUi((s) => s.xray);
  if (on) return null;
  return (
    <button type="button" onClick={() => setUi({ xray: true })} className="mt-1 w-full rounded-lg bg-violet-50 px-2 py-1 text-left text-[11px] text-violet-800 hover:bg-violet-100">
      Nyalakan X-Ray / Domain untuk melihat magnet elementer di dalam batang.
    </button>
  );
};

export const KutubPanel: React.FC = () => {
  const sub = useKutub((s) => s.sub);
  const mode = useKutub((s) => s.mode);
  return (
    <>
      {sub === '1a' && mode === 'interaksi' && <InteraksiPanel />}
      {sub === '1a' && mode === 'gantung' && <GantungPanel />}
      {sub === '1a' && mode === 'potong' && <PotongPanel />}
      {sub === '1a' && mode === 'bahan' && <BahanPanel />}
      {sub === '1b' && <DomainPanel />}
      {sub === '1c' && <BumiPanel />}
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => {
            const blob = new Blob([JSON.stringify(m1Snapshot(), null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'magnelab-modul1.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1500);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          <FileJson className="h-3.5 w-3.5" />
          JSON
        </button>
        <button type="button" onClick={() => downloadCanvasPng(`magnelab-kutub-${sub}.png`)} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100">
          <Image className="h-3.5 w-3.5" />
          Simpan PNG
        </button>
      </div>
    </>
  );
};

/* ---------------------------------------------------------- 1A interaksi --- */

const InteraksiPanel: React.FC = () => {
  const pair = useKutubLive((s) => s.pair);
  const magA = useKutub((s) => s.magA);
  const magB = useKutub((s) => s.magB);
  const fieldView = useKutub((s) => s.fieldView);
  const compasses = useKutub((s) => s.compasses);
  const selected = useKutub((s) => s.selected);
  const kind = pair?.kind ?? 'lemah';
  const f = pair ? Math.hypot(pair.fB[0], pair.fB[1]) : 0;
  return (
    <>
      <Section title="Interaksi kedua magnet" accent="#047857">
        <div className="flex flex-wrap items-center gap-2">
          {kind === 'tarik' && <StatusBadge tone="good">Tarik-menarik</StatusBadge>}
          {kind === 'tolak' && <StatusBadge tone="warn">Tolak-menolak</StatusBadge>}
          {kind === 'lemah' && <StatusBadge tone="info">Terlalu jauh — interaksi lemah</StatusBadge>}
          {pair && (
            <span className="text-xs font-semibold text-slate-700">
              Kutub berhadapan:{' '}
              <b style={{ color: poleCol(pair.facing[0]) }}>{pair.facing[0]}</b> – <b style={{ color: poleCol(pair.facing[1]) }}>{pair.facing[1]}</b>
            </span>
          )}
        </div>
        <div className="mt-2">
          <ShareBar label="Besar gaya magnet (relatif)" value={Math.min(1, Math.log10(1 + f * 4) / 1.6)} color="#D55E00" text={f < 0.05 ? '≈ 0' : fmt(f, 2)} />
        </div>
        <Note>
          <b>Kutub sejenis</b> (U–U, S–S) tolak-menolak; <b>kutub tak sejenis</b> (U–S) tarik-menarik. Makin dekat, makin besar gayanya. Seret salah satu magnet — magnet lain ikut terdorong atau tertarik.
        </Note>
      </Section>
      {(['A', 'B'] as const).map((k) => {
        const m = k === 'A' ? magA : magB;
        return (
          <Section key={k} title={`Magnet ${k}`} accent={selected === k ? '#1d4ed8' : '#94a3b8'}>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={m.kind === 'batang'} onClick={() => setMagnetKind(k, 'batang')}>
                Batang
              </Chip>
              <Chip active={m.kind === 'ladam'} onClick={() => setMagnetKind(k, 'ladam')}>
                Ladam (U)
              </Chip>
              <Chip onClick={() => rotateMagnet(k, Math.PI)} title="Putar 180° (tukar kutub yang menghadap)">
                <RefreshCw className="h-3.5 w-3.5" />
                Balik
              </Chip>
              <Chip onClick={() => rotateMagnet(k, Math.PI / 2)} title="Putar 90°">
                <RotateCw className="h-3.5 w-3.5" />
                90°
              </Chip>
            </div>
          </Section>
        );
      })}
      <Section title="Tampilan medan magnet" accent="#0072B2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['serbuk', 'Serbuk besi'],
              ['garis', 'Garis gaya'],
              ['keduanya', 'Keduanya'],
            ] as const
          ).map(([id, l]) => (
            <Chip key={id} active={fieldView === id} color="#0072B2" onClick={() => setKutub({ fieldView: id })}>
              {l}
            </Chip>
          ))}
          <Chip active={compasses} color="#b45309" onClick={() => setKutub({ compasses: !compasses })}>
            Kompas mini
          </Chip>
        </div>
        <OverlayHint what="serbuk besi dan garis gaya" />
        <Note>Serbuk besi berkumpul rapat di kutub — di situlah medan magnet paling kuat. Jarum kompas mini selalu searah garis gaya (U jarum menunjuk ke kutub S magnet).</Note>
      </Section>
    </>
  );
};

/* ---------------------------------------------------------- 1A gantung --- */

const GantungPanel: React.FC = () => {
  const deg = useKutubLive((s) => s.hangDeg);
  const settled = useKutubLive((s) => s.hangSettled);
  return (
    <Section title="Magnet gantung bebas" accent="#D7263D">
      <div className="grid grid-cols-2 gap-1.5">
        <Stat label="Simpangan dari utara" value={`${fmt(deg, 0)}°`} color={Math.abs(deg) < 3 ? '#047857' : '#b45309'} />
        <Stat label="Keadaan" value={settled ? 'Diam' : 'Berayun'} color={settled ? '#047857' : '#b45309'} />
      </div>
      <div className="mt-2">{settled ? <StatusBadge tone="good">Kutub U magnet menunjuk ke utara geografis</StatusBadge> : <StatusBadge tone="info">Tunggu sampai ayunan berhenti…</StatusBadge>}</div>
      <Note>
        Magnet yang digantung bebas selalu berhenti pada arah <b>utara–selatan</b>. Kutub U magnet ditarik ke utara karena di dekat Kutub Utara geografis terdapat <b>kutub S magnet Bumi</b> (kutub tak sejenis tarik-menarik). Inilah dasar kerja kompas.
      </Note>
      <div className="mt-2">
        <button type="button" onClick={() => setKutub((s) => ({ hangKick: s.hangKick + 1 }))} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
          <Shuffle className="h-3.5 w-3.5" /> Putar & lepaskan
        </button>
      </div>
    </Section>
  );
};

/* ---------------------------------------------------------- 1A potong --- */

const PotongPanel: React.FC = () => {
  const n = useKutub((s) => s.pieces);
  return (
    <Section title="Potong magnet" accent="#7c3aed">
      <div className="grid grid-cols-2 gap-1.5">
        <Stat label="Jumlah potongan" value={`${n}`} />
        <Stat label="Kutub per potongan" value="U dan S" color="#047857" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {([1, 2, 4, 8] as const).map((k) => (
          <Chip key={k} active={n === k} color="#7c3aed" onClick={() => setKutub({ pieces: k })}>
            {k === 1 ? 'Utuh' : `${k} potong`}
          </Chip>
        ))}
      </div>
      <Note>
        Seberapa kecil pun dipotong, <b>setiap potongan tetap memiliki kutub U dan S</b>. Tidak ada magnet yang hanya punya satu kutub, karena magnet elementer di dalamnya tetap tersusun searah. Cat merah/biru hanyalah penanda — potongan dari bagian merah pun punya ujung S.
      </Note>
      <XrayHint />
    </Section>
  );
};

/* ---------------------------------------------------------- 1A bahan --- */

const BahanPanel: React.FC = () => {
  const id = useKutub((s) => s.sample);
  const tested = useKutub((s) => s.tested);
  const near = useKutubLive((s) => s.nearSample);
  const info = MATERIALS[id];
  const cls = CLASS_INFO[info.cls];
  return (
    <>
      <Section title="Sampel terpilih" accent={cls.color}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900">{info.name}</p>
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white" style={{ background: cls.color }}>
            {cls.label}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-700">
          Reaksi terhadap magnet: <b>{info.reaction}</b>
        </p>
        <Note>{info.note}</Note>
        {near && (
          <div className="mt-2 rounded-xl bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
            Paling dekat ke magnet: <b>{MATERIALS[near.id].name}</b> — {near.stuck ? <b className="text-red-700">menempel</b> : <>simpangan {fmt(near.deg, 1)}°</>}
            {!near.stuck && Math.abs(MATERIALS[near.id].k) < 0.2 && Math.abs(near.deg) > 0.3 && <span className="text-slate-500"> (diperbesar {WEAK_EXAGGERATION}×)</span>}
          </div>
        )}
      </Section>
      <Section title="Klasifikasi bahan" accent="#0f172a" right={<span className="text-[11px] font-semibold text-slate-500">{tested.length}/10 diuji</span>}>
        {(['feromagnetik', 'paramagnetik', 'diamagnetik'] as MagClass[]).map((c) => (
          <div key={c} className="mb-1.5">
            <p className="text-[11px] font-bold" style={{ color: CLASS_INFO[c].color }}>
              {CLASS_INFO[c].label} <span className="font-medium text-slate-500">— {CLASS_INFO[c].desc}</span>
            </p>
            <div className="mt-0.5 flex flex-wrap gap-1">
              {MATERIAL_IDS.filter((m) => MATERIALS[m].cls === c).map((m) => {
                const done = tested.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setKutub({ sample: m })}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${id === m ? 'ring-2' : ''}`}
                    style={{ background: done ? `${CLASS_INFO[c].color}18` : '#f8fafc', color: done ? CLASS_INFO[c].color : '#94a3b8', ['--tw-ring-color' as string]: done ? CLASS_INFO[c].color : '#cbd5e1' }}
                  >
                    {done ? '✓ ' : ''}
                    {MATERIALS[m].name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <Note>Seret magnet mendekati tiap sampel. Hasil uji otomatis masuk “Tabel Data”.</Note>
        <OverlayHint what="arah gaya pada sampel" />
      </Section>
    </>
  );
};

/* ---------------------------------------------------------- 1B domains --- */

const DomainPanel: React.FC = () => {
  const material = useKutub((s) => s.material);
  const method = useKutub((s) => s.method);
  const rubPole = useKutub((s) => s.rubPole);
  const autoRub = useKutub((s) => s.autoRub);
  const inducerPole = useKutub((s) => s.inducerPole);
  const inducerGap = useKutub((s) => s.inducerGap);
  const dcOn = useKutub((s) => s.dcOn);
  const dcReverse = useKutub((s) => s.dcReverse);
  const heatOn = useKutub((s) => s.heatOn);
  const acOn = useKutub((s) => s.acOn);
  const acPulling = useKutub((s) => s.acPulling);
  const net = useKutubLive((s) => s.net);
  const endL = useKutubLive((s) => s.endL);
  const endR = useKutubLive((s) => s.endR);
  const temp = useKutubLive((s) => s.temp);
  const mat = BAR_MATERIALS[material];
  const poles = barPoles(net);
  const info = METHOD_INFO[method];
  return (
    <>
      <Section title={`Batang ${mat.name.toLowerCase()}`} accent={material === 'baja' ? '#475569' : '#94a3b8'}>
        <ShareBar label="Magnet elementer searah" value={Math.abs(net)} color="#7c3aed" text={`${Math.round(Math.abs(net) * 100)}%`} />
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Stat label="Ujung kiri" value={poles.left === '–' ? 'netral' : poles.left} color={poleCol(poles.left)} />
          <Stat label="Ujung kanan" value={poles.right === '–' ? 'netral' : poles.right} color={poleCol(poles.right)} />
          <Stat label="Klip (ki/ka)" value={`${method === 'induksi' ? '–' : clipsHeld(endL)} / ${method === 'ac' ? '–' : clipsHeld(endR)}`} />
        </div>
        <Note>{mat.note}</Note>
        <XrayHint />
      </Section>
      <Section title="Cara" accent={info.kind === 'buat' ? '#047857' : '#b91c1c'}>
        <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Membuat magnet</p>
        <div className="mt-0.5 flex flex-wrap gap-1">
          {MAKE.map((m) => (
            <Chip key={m} active={method === m} color="#047857" onClick={() => setMethod(m)}>
              {METHOD_SHORT[m]}
            </Chip>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wide text-red-700">Menghilangkan kemagnetan</p>
        <div className="mt-0.5 flex flex-wrap gap-1">
          {REMOVE.map((m) => (
            <Chip key={m} active={method === m} color="#b91c1c" onClick={() => setMethod(m)}>
              {METHOD_SHORT[m]}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-xs font-bold text-slate-800">{info.name}</p>
        <Note>{info.desc}</Note>
        <div className="mt-2 space-y-2">
          {method === 'gosok' && (
            <>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                Kutub penggosok:
                {(['U', 'S'] as const).map((p) => (
                  <Chip key={p} active={rubPole === p} color={p === 'U' ? N_COL : S_COL} onClick={() => setKutub({ rubPole: p })}>
                    {p}
                  </Chip>
                ))}
              </div>
              <Note>
                Arah gosok: kiri → kanan. Ujung kanan (terakhir digosok) akan menjadi kutub <b style={{ color: poleCol(rubPole === 'U' ? 'S' : 'U') }}>{rubPole === 'U' ? 'S' : 'U'}</b>.
              </Note>
              {autoRub > 0 && <StatusBadge tone="info">Menggosok… sisa {autoRub}×</StatusBadge>}
            </>
          )}
          {method === 'induksi' && (
            <>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                Kutub magnet induk:
                {(['U', 'S'] as const).map((p) => (
                  <Chip key={p} active={inducerPole === p} color={p === 'U' ? N_COL : S_COL} onClick={() => setKutub({ inducerPole: p })}>
                    {p}
                  </Chip>
                ))}
              </div>
              <FactorSlider label="Jarak magnet induk" value={inducerGap} min={0.03} max={2.3} step={0.01} unit="satuan" color="#7c3aed" format={(v) => fmt(v, 2)} onChange={(v) => setKutub({ inducerGap: v })} />
              <Note>
                Ujung terdekat menjadi kutub <b style={{ color: poleCol(inducerPole === 'U' ? 'S' : 'U') }}>{inducerPole === 'U' ? 'S' : 'U'}</b> (berlawanan dengan kutub magnet induk). Jauhkan magnet induk untuk membandingkan besi lunak dan baja.
              </Note>
            </>
          )}
          {method === 'dc' && (
            <div className="flex flex-wrap gap-1.5">
              <Chip active={dcOn} color="#047857" onClick={() => setKutub({ dcOn: !dcOn })}>
                <Power className="h-3.5 w-3.5" /> Sakelar {dcOn ? 'ON' : 'OFF'}
              </Chip>
              <Chip active={dcReverse} color="#b45309" onClick={() => setKutub({ dcReverse: !dcReverse })}>
                <RefreshCw className="h-3.5 w-3.5" /> Balik baterai
              </Chip>
            </div>
          )}
          {method === 'panas' && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <Stat label="Suhu batang" value={`${Math.round(temp)} °C`} color={temp >= CURIE_C ? '#b91c1c' : '#0f172a'} />
                <Stat label="Suhu Curie" value={`${CURIE_C} °C`} />
              </div>
              <Chip active={heatOn} color="#ea580c" onClick={() => setKutub({ heatOn: !heatOn })}>
                <Flame className="h-3.5 w-3.5" /> {heatOn ? 'Matikan pembakar' : 'Nyalakan pembakar'}
              </Chip>
            </>
          )}
          {method === 'pukul' && (
            <div className="flex flex-wrap gap-1.5">
              <Chip color="#334155" onClick={() => setKutub((s) => ({ hammerNonce: s.hammerNonce + 1 }))}>
                <Hammer className="h-3.5 w-3.5" /> Pukul 1×
              </Chip>
              <Chip color="#334155" onClick={() => setKutub((s) => ({ hammerNonce: s.hammerNonce + 5 }))}>
                <Hammer className="h-3.5 w-3.5" /> Pukul 5×
              </Chip>
            </div>
          )}
          {method === 'ac' && (
            <div className="flex flex-wrap gap-1.5">
              <Chip active={acOn} color="#b45309" onClick={() => setKutub({ acOn: !acOn })}>
                <Zap className="h-3.5 w-3.5" /> Arus AC {acOn ? 'ON' : 'OFF'}
              </Chip>
              <Chip active={acPulling} color="#7c3aed" disabled={!acOn} onClick={() => setKutub({ acPulling: !acPulling })} title={acOn ? undefined : 'Nyalakan arus AC dahulu'}>
                <MoveRight className="h-3.5 w-3.5" /> Tarik menjauh
              </Chip>
            </div>
          )}
        </div>
      </Section>
      <Section title="Besi lunak vs baja" accent="#0f172a">
        <Note>
          <b>Besi lunak</b>: magnet elementer mudah diarahkan → mudah dijadikan magnet, tetapi cepat kembali acak (magnet <b>sementara</b>; dipakai pada elektromagnet). <b>Baja</b>: magnet elementer sulit diarahkan, tetapi bertahan (magnet <b>tetap/permanen</b>).
        </Note>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip onClick={logMagnetState}>
            <ClipboardPlus className="h-3.5 w-3.5" /> Catat ke tabel
          </Chip>
          <Chip onClick={() => resetDomains(getKutub().material)}>
            <Shuffle className="h-3.5 w-3.5" /> Acak lagi
          </Chip>
        </div>
      </Section>
    </>
  );
};

/* ---------------------------------------------------------- 1C Bumi --- */

const BumiPanel: React.FC = () => {
  const lat = useKutub((s) => s.lat);
  const lon = useKutub((s) => s.lon);
  const wind = useKutub((s) => s.wind);
  const pr = probe(lat, lon);
  return (
    <>
      <Section title="Kompas & inklinometer di pin" accent="#be123c">
        <div className="grid grid-cols-2 gap-1.5">
          <Stat label="Deklinasi" value={`${fmt(pr.declination)}°`} color="#be123c" />
          <Stat label="Inklinasi" value={`${fmt(pr.inclination)}°`} color="#7c3aed" />
        </div>
        <Note>
          <b>Deklinasi</b>: jarum kompas menyimpang {declinationWord(pr.declination)} dari arah utara–selatan geografis. <b>Inklinasi</b>: jarum inklinasi miring {fmt(Math.abs(pr.inclination))}° terhadap bidang datar,{' '}
          {Math.abs(pr.inclination) < 3 ? 'hampir mendatar (di dekat khatulistiwa magnet).' : pr.inclination > 0 ? 'ujung U jarum menukik ke bawah.' : 'ujung U jarum terangkat (ujung S menukik).'}
        </Note>
        <div className="mt-2 space-y-2">
          <FactorSlider label="Lintang" value={lat} min={-89} max={89} step={0.5} unit="°" color="#be123c" format={(v) => `${fmt(Math.abs(v), 1)} ${v >= 0 ? 'LU' : 'LS'}`} onChange={(v) => setKutub({ lat: v, place: 'custom' })} />
          <FactorSlider label="Bujur" value={lon} min={-180} max={180} step={0.5} unit="°" color="#be123c" format={(v) => `${fmt(Math.abs(v), 1)} ${v >= 0 ? 'BT' : 'BB'}`} onChange={(v) => setKutub({ lon: v, place: 'custom' })} />
        </div>
        <div className="mt-2">
          <Chip onClick={logProbe}>
            <ClipboardPlus className="h-3.5 w-3.5" /> Catat pengukuran
          </Chip>
        </div>
      </Section>
      <Section title="Magnet Bumi" accent="#7c3aed">
        <Note>
          Bumi berperilaku seperti magnet batang raksasa yang miring ≈ {Math.round(dipoleTilt())}° terhadap sumbu rotasi. <b>Kutub Utara geografis</b> berdekatan dengan <b>kutub S magnet Bumi</b>, dan <b>Kutub Selatan geografis</b> berdekatan dengan <b>kutub U magnet Bumi</b>. Karena itu ujung U jarum kompas menunjuk ke utara.
        </Note>
        <Note>Inklinasi ≈ 0° di khatulistiwa magnet dan ≈ 90° di kutub magnet (tan I = 2 tan lintang magnet). Nilai di sini dari model magnet batang (dipol).</Note>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <Stat label="Lintang magnet" value={`${fmt(pr.magLat)}°`} />
          <Stat label="Kemiringan sumbu" value={`≈ ${Math.round(dipoleTilt())}°`} />
        </div>
        <div className="mt-2">
          <Chip active={wind} color="#b45309" onClick={() => setKutub({ wind: !wind })}>
            <Wind className="h-3.5 w-3.5" /> Angin matahari
          </Chip>
        </div>
        <OverlayHint what="garis gaya Bumi dan magnetosfer" />
      </Section>
    </>
  );
};

/* ------------------------------------------------------------------- dock --- */

export const KutubDock: React.FC = () => {
  const sub = useKutub((s) => s.sub);
  const mode = useKutub((s) => s.mode);
  const pieces = useKutub((s) => s.pieces);
  const method = useKutub((s) => s.method);
  const heatOn = useKutub((s) => s.heatOn);
  const dcOn = useKutub((s) => s.dcOn);
  const acOn = useKutub((s) => s.acOn);
  const autoRub = useKutub((s) => s.autoRub);
  if (sub === '1a') {
    if (mode === 'interaksi')
      return (
        <>
          <DockButton onClick={() => rotateMagnet('B', Math.PI)}>
            <RefreshCw className="h-4 w-4" /> Balik magnet B
          </DockButton>
          <DockButton onClick={() => rotateMagnet('A', Math.PI)}>
            <RefreshCw className="h-4 w-4" /> Balik magnet A
          </DockButton>
          <DockButton onClick={() => rotateMagnet('B', Math.PI / 2)}>
            <RotateCw className="h-4 w-4" /> Putar B 90°
          </DockButton>
          <DockButton onClick={resetMagnets}>
            <Magnet className="h-4 w-4" /> Susun ulang
          </DockButton>
        </>
      );
    if (mode === 'gantung')
      return (
        <DockButton primary onClick={() => setKutub((s) => ({ hangKick: s.hangKick + 1 }))}>
          <Shuffle className="h-4 w-4" /> Putar & lepaskan
        </DockButton>
      );
    if (mode === 'potong')
      return (
        <>
          <DockButton primary disabled={pieces >= 8} onClick={cutMore}>
            <Scissors className="h-4 w-4" /> Potong Magnet {pieces < 8 ? `(→ ${pieces * 2})` : ''}
          </DockButton>
          <DockButton disabled={pieces === 1} onClick={() => setKutub({ pieces: 1 })}>
            <Magnet className="h-4 w-4" /> Utuhkan lagi
          </DockButton>
        </>
      );
    return (
      <DockButton onClick={() => setKutub({ tested: [] })}>
        <RefreshCw className="h-4 w-4" /> Ulangi uji bahan
      </DockButton>
    );
  }
  if (sub === '1b')
    return (
      <>
        {[...MAKE, ...REMOVE].map((m, i) => (
          <React.Fragment key={m}>
            {i === 3 && <span className="mx-0.5 h-5 w-px bg-slate-200" />}
            <DockButton active={method === m} onClick={() => setMethod(m)} title={METHOD_INFO[m].name}>
              {METHOD_SHORT[m]}
            </DockButton>
          </React.Fragment>
        ))}
        <span className="mx-0.5 h-5 w-px bg-slate-200" />
        {method === 'gosok' && (
          <DockButton primary onClick={() => setKutub({ autoRub: autoRub > 0 ? 0 : 10 })}>
            {autoRub > 0 ? 'Berhenti' : 'Gosok 10×'}
          </DockButton>
        )}
        {method === 'pukul' && (
          <DockButton primary onClick={() => setKutub((s) => ({ hammerNonce: s.hammerNonce + 1 }))}>
            <Hammer className="h-4 w-4" /> Pukul
          </DockButton>
        )}
        {method === 'panas' && (
          <DockButton primary onClick={() => setKutub({ heatOn: !heatOn })}>
            <Flame className="h-4 w-4" /> {heatOn ? 'Matikan' : 'Panaskan'}
          </DockButton>
        )}
        {method === 'dc' && (
          <DockButton primary onClick={() => setKutub({ dcOn: !dcOn })}>
            <Power className="h-4 w-4" /> Sakelar {dcOn ? 'OFF' : 'ON'}
          </DockButton>
        )}
        {method === 'ac' && (
          <DockButton primary onClick={() => (acOn ? setKutub({ acPulling: true }) : setKutub({ acOn: true }))}>
            <Zap className="h-4 w-4" /> {acOn ? 'Tarik menjauh' : 'Nyalakan AC'}
          </DockButton>
        )}
        <DockButton onClick={logMagnetState}>
          <ClipboardPlus className="h-4 w-4" /> Catat
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton primary onClick={logProbe}>
        <ClipboardPlus className="h-4 w-4" /> Catat pengukuran
      </DockButton>
      <DockButton onClick={() => setKutub((s) => ({ wind: !s.wind }))}>
        <Wind className="h-4 w-4" /> Angin matahari
      </DockButton>
    </>
  );
};
