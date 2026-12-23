import React from 'react';
import { ArrowUpRight, Focus, Lightbulb, Play, Shuffle, Square, Tag } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { ARAH, BENDA, type AcuanId, type BendaId, type TempatId } from '../../math/posisi';
import { MODE, type ModePola } from '../../math/pola';
import { AKSI, SEMUA_AKSI, type Tempo } from '../../math/robot';
import { arahStore, aturIrama, aturPola, bacaIrama, bacaPola, gantiAcuan, gerakStore, intiIrama, intiTampak, kalimat2, kalimatFokus, pilihAksi, polaStore, putar3, putar4, useArah, useGerak, usePola, useRel, type PolaId } from '../../store/labStore';
import { gambarAksi } from '../scenes/GerakScene';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';

/* Notebook page and dock of each module. */

const ic = 'h-5 w-5';
const nyala = 'bg-[var(--mod-tint)] !text-[var(--mod)]';
const INTI: Array<{ id: PolaId; label: string }> = [{ id: 'AB', label: 'AB' }, { id: 'AAB', label: 'AAB' }, { id: 'ABB', label: 'ABB' }, { id: 'ABC', label: 'ABC' }];
const PilihInti: React.FC<{ value: PolaId; onChange: (v: PolaId) => void }> = ({ value, onChange }) => (
  <div className="space-y-1">
    <Segment value={value} options={INTI} onChange={onChange} />
    <Segment value={value} options={[{ id: 'bebas' as PolaId, label: 'Buat sendiri' }]} onChange={onChange} />
  </div>
);

const ArahPanel: React.FC = () => {
  const s = useArah((v) => v);
  const k = kalimatFokus(s);
  const di = Object.fromEntries((Object.entries(s.taruh) as Array<[BendaId, string]>).map(([b, a]) => [a, b])) as Record<string, BendaId | undefined>;
  return (
    <>
      <Blok title="Kalimat posisi" say={k ?? undefined}>
        <p className="font-hand py-1 text-[21px] font-bold leading-snug text-[var(--mod)]">{k ?? 'Ketuk satu mainan, lalu ketuk tempatnya.'}</p>
      </Blok>
      <Blok title={`Di sekitar ${s.acuan}`}>
        {ARAH.map((a) => <Baris key={a} label={a} kuat={!!s.fokus && s.taruh[s.fokus] === a}>{di[a] ? BENDA[di[a]!].pendek : <span className="font-normal text-slate-400">kosong</span>}</Baris>)}
      </Blok>
      <Blok title="Ingat"><Catatan>Kanan dan kiri dilihat dari tempat dudukmu. Coba lihat dari <b>Atas</b> dan <b>Samping</b> untuk memeriksa depan dan belakang.</Catatan></Blok>
    </>
  );
};
const RelatifPanel: React.FC<{ t: TempatId }> = ({ t }) => {
  const s = useRel((v) => v);
  const ks = kalimat2(s, t);
  const pin = s.pin[t];
  return (
    <>
      <Blok title={pin ? `Acuan: ${BENDA[pin].nama}` : 'Benda acuan'} say={ks.map((k) => k.teks).join(' ') || undefined}>
        {ks.length ? ks.map((k) => <Catatan key={k.b}>{k.teks}</Catatan>) : <Catatan>Letakkan paling sedikit dua mainan, lalu ketuk salah satunya.</Catatan>}
      </Blok>
      <Blok title="Coba"><Catatan>Ketuk mainan lain. Pin kuning pindah, lalu semua kalimatnya ikut berubah, padahal mainannya tetap di tempat!</Catatan><Catatan>Seret mainan untuk memindahkannya.</Catatan></Blok>
    </>
  );
};
const PolaPanel: React.FC = () => {
  const s = usePola((v) => v);
  const inti = intiTampak(s);
  const baca = bacaPola(s);
  return (
    <>
      <Blok title="Apa yang berulang?"><Segment stack value={s.mode} options={(Object.keys(MODE) as ModePola[]).map((id) => ({ id, label: MODE[id] }))} onChange={(mode) => aturPola({ mode })} /></Blok>
      <Blok title="Pola"><PilihInti value={s.inti} onChange={(v) => aturPola({ inti: v })} /></Blok>
      <Blok title="Bacaannya" say={baca || undefined}>
        <Catatan>{baca ? `${baca}${s.isi.includes(null) ? ', …' : ''}` : 'Jalurnya masih kosong.'}</Catatan>
        {s.inti === 'bebas' && <Catatan>{inti ? <>Bagian yang berulang: <b>{inti.huruf}</b></> : 'Belum ada bagian yang berulang dua kali.'}</Catatan>}
      </Blok>
    </>
  );
};
const GerakPanel: React.FC = () => {
  const s = useGerak((v) => v);
  const inti = intiIrama(s);
  const baca = bacaIrama(s);
  return (
    <>
      <Blok title="Tempo"><Segment value={s.tempo} options={[{ id: 'lambat' as Tempo, label: 'Lambat' }, { id: 'sedang' as Tempo, label: 'Sedang' }]} onChange={(tempo) => gerakStore.set({ tempo, main: false })} /></Blok>
      <Blok title="Pola"><PilihInti value={s.inti} onChange={(v) => aturIrama({ inti: v })} /></Blok>
      <Blok title="Bacaannya" say={baca || undefined}>
        <Catatan>{baca || 'Kotaknya masih kosong.'}</Catatan>
        <Catatan>{inti ? <>Bagian yang berulang: <b>{inti.huruf}</b></> : 'Belum terdengar bagian yang berulang. Boleh saja, coba dengarkan!'}</Catatan>
      </Blok>
    </>
  );
};
export const Panel: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub.relatif) as TempatId;
  return m === 'arah' ? <ArahPanel /> : m === 'relatif' ? <RelatifPanel t={sub} /> : m === 'pola' ? <PolaPanel /> : <GerakPanel />;
};

const ArahDock: React.FC = () => {
  const s = useArah((v) => v);
  return (
    <>
      <Segment value={s.acuan} options={[{ id: 'meja' as AcuanId, label: 'Meja' }, { id: 'kursi' as AcuanId, label: 'Kursi' }]} onChange={gantiAcuan} />
      <Btn className={s.sorot ? nyala : ''} onClick={() => arahStore.set({ sorot: !s.sorot })}><ArrowUpRight className={ic} />Sorot Arah</Btn>
      <Btn className={s.label ? nyala : ''} onClick={() => arahStore.set({ label: !s.label })}><Tag className={ic} />Label</Btn>
    </>
  );
};
const RelatifDock: React.FC = () => (
  <p className="flex h-14 items-center gap-2.5 px-4 text-[15px] font-bold text-slate-700"><Lightbulb className={`${ic} text-[var(--mod)]`} />Ketuk satu mainan untuk menjadikannya acuan</p>
);
const PolaDock: React.FC = () => {
  const s = usePola((v) => v);
  return (
    <>
      <Btn className={s.lensa ? nyala : ''} onClick={() => polaStore.set({ lensa: !s.lensa })}><Focus className={ic} />Lensa Inti Pola</Btn>
      <Btn onClick={() => aturPola({ ragam: s.ragam + 1 })}><Shuffle className={ic} />Ganti Balok</Btn>
      <Btn primary glow={!s.main && s.isi.every(Boolean)} onClick={putar3}>{s.main ? <Square className={ic} /> : <Play className={ic} />}{s.main ? 'Berhenti' : 'Putar Urutan'}</Btn>
    </>
  );
};
const GerakDock: React.FC = () => {
  const s = useGerak((v) => v);
  return (
    <>
      {SEMUA_AKSI.map((a) => (
        <button key={a} type="button" disabled={s.main} aria-label={AKSI[a].nama} onClick={() => pilihAksi(a)} className="flex h-[76px] w-[76px] flex-col items-center justify-end rounded-[10px] pb-1 text-[13px] font-bold text-slate-700 transition hover:bg-slate-100 active:scale-[0.96] disabled:opacity-35 max-[1100px]:w-[70px]">
          <img src={gambarAksi(a)} alt="" draggable={false} className="h-[52px] w-[52px] object-contain" />
          {AKSI[a].nama}
        </button>
      ))}
      <Btn title="Ganti gerakan" className="!px-0" disabled={s.main} onClick={() => aturIrama({ ragam: s.ragam + 1, inti: s.inti === 'bebas' ? 'AB' : s.inti })}><Shuffle className={ic} /></Btn>
      <Btn primary glow={!s.main && !s.ketuk.includes(null)} onClick={putar4}>{s.main ? <Square className={ic} /> : <Play className={ic} />}{s.main ? 'Berhenti' : 'Putar'}</Btn>
    </>
  );
};
export const Dock: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return m === 'arah' ? <ArahDock /> : m === 'relatif' ? <RelatifDock /> : m === 'pola' ? <PolaDock /> : <GerakDock />;
};
