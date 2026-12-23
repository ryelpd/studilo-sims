import React from 'react';
import { ArrowLeftRight, Copy, Image, Play, Plus, Shuffle } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { balikOperasi, bilanganStore, gambarStore, gantiBenda, gantiMaks, geserMulai, geserNilai, geserUbin, kreasiStore, langkahKreasi, mainkan, misteriStore, pakaiSoal, panjangkan, pasMisteri, pilihBilangan, pilihGambar, polaBilangan, polaGambar, setArah, setBendaKreasi, setLangkah, soalBaru, sukuBilangan, sukuGambar, sukuKreasi, tambahRak, tiru } from '../../store/labStore';
import * as T from '../../math/pola';
import { simpanKartu } from '../scenes/cetakan';
import { foto } from './foto';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
const Simpan: React.FC<{ glow?: boolean }> = ({ glow }) => <Btn primary className="mb-3 mt-1 w-full" glow={glow} onClick={() => void simpanKartu()}><Image className={ic} />Simpan Kartu Pola (PNG)</Btn>;
const PilihArah: React.FC<{ value: T.Arah; onChange: (a: T.Arah) => void }> = ({ value, onChange }) => <Segment<T.Arah> value={value} options={[{ id: 'besar', label: 'Membesar (+)' }, { id: 'kecil', label: 'Mengecil (−)' }]} onChange={(a) => a !== value && onChange(a)} />;
const PilihBenda: React.FC<{ value: T.BendaId; onChange: (b: T.BendaId) => void }> = ({ value, onChange }) => <Pilihan<T.BendaId> label="Benda" value={value} options={T.SEMUA_BENDA.map((b) => ({ id: b, label: T.BENDA[b], gambar: foto(b) }))} onChange={onChange} />;
/** −10 −1 [value] +1 +10 */
const Stepper: React.FC<{ label: string; nilai: React.ReactNode; geser: (d: number) => void; langkah?: number[]; mati?: boolean }> = ({ label, nilai, geser, langkah = [10, 1], mati }) => {
  const tombol = (d: number) => <button key={d} type="button" aria-label={`${label} ${d < 0 ? 'kurang' : 'tambah'} ${Math.abs(d)}`} disabled={mati} onClick={() => geser(d)} className="flex h-16 w-[58px] items-center justify-center rounded-[10px] text-[19px] font-bold tabular-nums text-[var(--mod)] transition hover:bg-slate-100 active:scale-[0.96] disabled:opacity-35">{T.tanda(d)}</button>;
  return (
    <div role="group" aria-label={label} className="flex items-center">
      {langkah.map((d) => tombol(-d))}
      <span className="flex min-w-[62px] flex-col items-center px-1"><span className="whitespace-nowrap text-[11.5px] font-semibold leading-tight text-slate-500">{label}</span><b className="text-[25px] leading-tight tabular-nums text-slate-900">{nilai}</b></span>
      {[...langkah].reverse().map(tombol)}
    </div>
  );
};
/** The terms with the jumps between them, as in an exercise book. */
const Deret: React.FC<{ suku: T.Suku[]; langkah: number; lensa: boolean }> = ({ suku, langkah, lensa }) => {
  const d = T.lompatan(suku);
  return (
    <div className="flex flex-wrap items-center gap-y-1.5 pb-1.5 text-[19px] font-bold tabular-nums">
      {suku.map((v, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={`mx-1 rounded-[6px] px-1.5 py-0.5 text-[12.5px] ${d[i - 1] === null || (!lensa && d[i - 1] === langkah) ? 'text-slate-400' : d[i - 1] !== langkah ? 'bg-amber-200 text-amber-950' : langkah < 0 ? 'bg-pink-100 text-pink-800' : 'bg-emerald-100 text-emerald-800'}`}>{d[i - 1] === null || (!lensa && d[i - 1] === langkah) ? '→' : T.tanda(d[i - 1]!)}</span>}
          <span className={v === null ? 'text-slate-400' : 'text-slate-900'}>{v ?? '?'}</span>
        </React.Fragment>
      ))}
    </div>
  );
};
const Contoh: React.FC<{ daftar: T.Pola[]; ke: number; n: number; onPilih: (i: number) => void }> = ({ daftar, ke, n, onPilih }) => (
  <Blok title="Contoh pola">
    <div className="grid gap-1 pb-2">
      {daftar.map((p, i) => <button key={i} type="button" aria-pressed={i === ke} onClick={() => onPilih(i)} className={`flex h-12 w-full items-center rounded-[10px] px-3 text-left text-[16.5px] font-bold tabular-nums transition ${i === ke ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-800 hover:bg-slate-100'}`}>{T.tulisPola(p, n)}</button>)}
    </div>
  </Blok>
);
const Aturan: React.FC<{ suku: T.Suku[]; langkah: number; lensa: boolean }> = ({ suku, langkah, lensa }) => {
  const tahu = lensa || T.lengkap(suku, langkah);
  return (
    <Blok title="Aturan pola" say={tahu ? T.kalimatAturan(langkah) : undefined}>
      <Deret suku={suku} langkah={langkah} lensa={tahu} />
      <Catatan>{tahu ? <b className="text-[var(--mod)]">{T.kalimatAturan(langkah)}</b> : 'Nyalakan Lensa untuk melihat aturannya.'}</Catatan>
    </Blok>
  );
};

/* ------------------------------------------------- 1 */
const PanelGambar: React.FC = () => {
  const s = gambarStore.use((x) => x);
  const { langkah } = polaGambar(s);
  const suku = sukuGambar(s);
  return (
    <>
      <Aturan suku={suku} langkah={langkah} lensa={s.lensa} />
      <Contoh daftar={T.GAMBAR[s.arah]} ke={s.ke} n={3} onPilih={(i) => pilihGambar(s.arah, i)} />
      <Simpan glow={T.lengkap(suku, langkah)} />
    </>
  );
};
const DockGambar: React.FC = () => {
  const s = gambarStore.use((x) => x);
  return (
    <>
      <PilihArah value={s.arah} onChange={(a) => pilihGambar(a)} />
      <PilihBenda value={s.benda} onChange={gantiBenda} />
      <Stepper label={`Gambar ${s.pilih + 1}`} nilai={s.isi[s.pilih - T.DIBERI] ?? '?'} geser={tambahRak} langkah={[1]} />
      <Btn title={`Tiru Gambar ${s.pilih}`} onClick={tiru}><Copy className={ic} />Tiru Gambar {s.pilih}</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const PanelBilangan: React.FC = () => {
  const s = bilanganStore.use((x) => x);
  const { langkah } = polaBilangan(s);
  const suku = sukuBilangan(s);
  return (
    <>
      <Aturan suku={suku} langkah={langkah} lensa={s.lensa} />
      {s.papan && <Blok title="Papan 1–100"><Catatan>{T.jejak(langkah)}</Catatan></Blok>}
      <Contoh daftar={T.BILANGAN[s.arah]} ke={s.ke} n={4} onPilih={(i) => pilihBilangan(s.arah, i)} />
      <Simpan glow={T.lengkap(suku, langkah)} />
    </>
  );
};
const DockBilangan: React.FC = () => {
  const s = bilanganStore.use((x) => x);
  const suku = sukuBilangan(s);
  return (
    <>
      <PilihArah value={s.arah} onChange={(a) => pilihBilangan(a)} />
      <Stepper label="Isi ubin" nilai={s.pilih === null ? '–' : (suku[s.pilih] ?? '?')} geser={geserUbin} mati={s.pilih === null} />
      <Btn primary onClick={mainkan}><Play className={ic} />Lompat!</Btn>
      <Btn title="Tambah satu ubin" disabled={s.n >= T.panjangMaks(polaBilangan(s))} onClick={panjangkan}><Plus className={ic} />Ubin</Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const PanelMisteri: React.FC = () => {
  const s = misteriStore.use((x) => x);
  const pas = pasMisteri(s);
  const nilai = pas ? s.nilai : null;
  return (
    <>
      <Blok title="Hubungan kebalikan" say={s.buka ? ([0, s.soal.x === 'b' ? 1 : 2] as const).map((b) => T.tulisMisteri(s.soal, nilai, b)).join('. ') : undefined}>
        {s.buka ? (
          <div className="grid gap-1 pb-1">{([0, 1, 2] as const).map((b) => <div key={b} className={`flex h-11 items-center rounded-[10px] px-3 text-[19px] font-bold tabular-nums ${b === s.soal.bentuk ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-800'}`}>{T.tulisMisteri(s.soal, nilai, b)}</div>)}</div>
        ) : <><div className="flex h-12 items-center rounded-[10px] bg-[var(--mod-tint)] px-3 text-[22px] font-bold tabular-nums text-[var(--mod)]">{T.tulisMisteri(s.soal, null)}</div><Catatan>Samakan panjang batang untuk membuka kotaknya.</Catatan></>}
      </Blok>
      <Blok title="Soal">
        <Segment<20 | 100> value={s.maks} options={[{ id: 20, label: 'Sampai 20' }, { id: 100, label: 'Sampai 100' }]} onChange={gantiMaks} />
        <div className="grid grid-cols-2 gap-1 py-1.5">{T.SOAL.map((m, i) => <button key={i} type="button" onClick={() => pakaiSoal(m)} className="flex h-12 items-center justify-center rounded-[10px] bg-slate-50 text-[15px] font-bold tabular-nums text-slate-800 transition hover:bg-slate-100">{T.tulisMisteri(m, null)}</button>)}</div>
      </Blok>
      <Simpan glow={pas} />
    </>
  );
};
const DockMisteri: React.FC = () => {
  const s = misteriStore.use((x) => x);
  return (
    <>
      <Stepper label="Batang ungu" nilai={s.nilai} geser={geserNilai} />
      <Btn title="Hubungan Kebalikan (+ ↔ −)" onClick={balikOperasi}><ArrowLeftRight className={ic} />Kebalikan (+ ↔ −)</Btn>
      <Btn primary onClick={soalBaru}><Shuffle className={ic} />Soal Baru</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelKreasi: React.FC = () => {
  const s = kreasiStore.use((x) => x);
  const l = langkahKreasi(s);
  const suku = sukuKreasi(s).map((v, i) => (s.tutup.includes(i) ? null : v));
  return (
    <>
      <Blok title="Polaku" say={s.tutup.length ? undefined : `${sukuKreasi(s).join(', ')}. ${T.kalimatAturan(l)}`}>
        <Deret suku={suku} langkah={l} lensa={s.lensa} />
        <Catatan>{s.tutup.length ? 'Aturannya rahasia. Tukar dengan teman sebangku!' : <b className="text-[var(--mod)]">{T.kalimatAturan(l)}</b>}</Catatan>
      </Blok>
      <Blok title="Kotak rahasia"><Catatan>Ketuk satu gambar atau bilangan untuk menutupnya. Ketuk lagi untuk membukanya.</Catatan></Blok>
      <Simpan />
    </>
  );
};
const DockKreasi: React.FC = () => {
  const s = kreasiStore.use((x) => x);
  return (
    <>
      <PilihArah value={s.arah} onChange={setArah} />
      <PilihBenda value={s.benda} onChange={setBendaKreasi} />
      <Stepper label="Mulai" nilai={s.mulai} geser={geserMulai} />
      <Stepper label="Aturan" nilai={T.tanda(langkahKreasi(s))} geser={(d) => setLangkah(T.jepit(s.langkah + d, 1, 10))} langkah={[1]} />
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { gambar: [PanelGambar, DockGambar], bilangan: [PanelBilangan, DockBilangan], misteri: [PanelMisteri, DockMisteri], kreasi: [PanelKreasi, DockKreasi] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
