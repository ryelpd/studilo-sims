import React from 'react';
import { ArrowRightLeft, Combine, Eraser, FlipHorizontal2, Hash, Lightbulb, Ruler, RotateCcw, RotateCw, Save, Shuffle, Split, Trash2, Triangle, Undo2 } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';
import { useUi } from '../../store/uiStore';
import { KELUARGA, UJI, URAI, URAIS, bangun, type BangunId, type Keluarga, type UraiId } from '../../math/bangun';
import { catatan, ciri as hitungCiri, kotak, nama, type Ciri, type Poli } from '../../math/geom';
import { KEPING, TARGET, bentuk, kalimatCara, penuh, type TargetId } from '../../math/susun';
import { WARNA_SEJAJAR, WARNA_SUDUT, angkaId } from '../three/karton';
import * as L from '../../store/labStore';

/* The notebook: what the shape is like, or the ways found so far. The dock: what to work on and the actions. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200 max-[1100px]:mx-0" />;

/** Small drawing of polygons (y up). */
export const Mini: React.FC<{ polis: Array<{ p: Poli; warna: string }>; w: number; h: number }> = ({ polis, w, h }) => {
  const b = kotak(polis.flatMap((q) => q.p));
  const s = Math.min((w - 6) / b.w, (h - 6) / b.h);
  const [ox, oy] = [w / 2 - ((b.x0 + b.x1) / 2) * s, h / 2 + ((b.y0 + b.y1) / 2) * s];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      {polis.map((q, i) => (
        <polygon key={i} points={q.p.map(([x, y]) => `${(ox + x * s).toFixed(1)},${(oy - y * s).toFixed(1)}`).join(' ')} fill={q.warna} stroke="#3b3a37" strokeWidth={1.3} strokeLinejoin="round" />
      ))}
    </svg>
  );
};
export const gambarSusun = (c: Parameters<typeof kalimatCara>[0]) => c.map((l) => ({ p: bentuk(l), warna: KEPING[l.id].warna }));
export const gambarUrai = (id: UraiId, cuts: L.Potong[]) => L.potongan(id, cuts).map((p) => ({ p, warna: L.WARNA_NAMA(nama(p)) }));

const JENIS = [['siku', 'siku-siku'], ['lancip', 'lancip'], ['tumpul', 'tumpul'], ['refleks', 'lebih dari 180°']] as const;
const CiriBangun: React.FC<{ c: Ciri }> = ({ c }) => {
  const panjang = [...new Set(c.sisi.map((s) => angkaId(s)))];
  return (
    <>
      <Baris label="Sisi">{c.n}</Baris>
      <Baris label="Panjang sisi">{panjang.length > 3 ? 'berbeda-beda' : panjang.join(' dan ')}</Baris>
      <Baris label="Sisi sejajar" warna={c.pasang ? WARNA_SEJAJAR[0] : undefined}>{c.pasang ? `${c.pasang} pasang` : 'tidak ada'}</Baris>
      {JENIS.map(([j, t]) => {
        const n = c.jenis.filter((x) => x === j).length;
        return n ? <Baris key={j} label={`Sudut ${t}`} warna={WARNA_SUDUT[j]}>{n}</Baris> : null;
      })}
      <Baris label="Sumbu simetri" warna={c.simetri.length ? '#8a62b8' : undefined}>{c.simetri.length || 'tidak ada'}</Baris>
    </>
  );
};

/* ------------------------------------------------------------ notebook */
const PanelGaleri: React.FC = () => {
  const s = L.galeri.use((x) => x);
  const b = bangun(s.id);
  const n = L.banyakSisi(s.id);
  const teks = n ? catatan(b.p) : s.id === 'terbuka' ? 'Garisnya tidak bertemu, jadi bukan bangun segi banyak.' : 'Punya garis lengkung, jadi bukan bangun segi banyak.';
  return (
    <>
      <Blok title={b.nama} say={`${b.nama}. ${n ? `Punya ${n} sisi dan ${n} sudut. ` : ''}${teks}`}>
        {n > 0 && <Baris label="Sisi">{n}</Baris>}
        {n > 0 && <Baris label="Titik sudut">{n}</Baris>}
        <Catatan>{teks}</Catatan>
      </Blok>
      <Blok title="Coba ini"><Catatan>Putar bangunnya dengan jari. Apakah banyak sisinya berubah?</Catatan></Blok>
    </>
  );
};
const PanelPilah: React.FC = () => {
  const { kartu, pilih } = L.pilah.use((x) => x);
  const k = pilih === null ? null : kartu[pilih];
  return (
    <>
      <Blok title="Isi laci">
        {(Object.keys(KELUARGA) as Keluarga[]).map((f) => <Baris key={f} label={KELUARGA[f].nama}>{kartu.filter((q) => q.laci === f).length}</Baris>)}
      </Blok>
      <Blok title={k ? 'Yang kupegang' : 'Cara memilah'}>
        <Catatan>{k ? (L.banyakSisi(k.id) ? `Bangun dengan ${L.banyakSisi(k.id)} sisi lurus.` : 'Garisnya melengkung atau terbuka.') : 'Seret bangun ke lacinya, atau ketuk bangun lalu ketuk laci.'}</Catatan>
      </Blok>
    </>
  );
};
const PanelInspektor: React.FC = () => {
  const { id, lapis } = L.ciri.use((x) => x);
  const p = bangun(id).p;
  const c = hitungCiri(p);
  const teks = catatan(p, c);
  return (
    <>
      <Blok title="Ciri-cirinya" say={`${bangun(id).nama} punya ${c.n} sisi, ${c.pasang ? `${c.pasang} pasang sisi sejajar` : 'tidak ada sisi sejajar'}, dan ${c.simetri.length ? `${c.simetri.length} sumbu simetri` : 'tidak ada sumbu simetri'}. ${teks}`}>
        <CiriBangun c={c} />
      </Blok>
      <Blok title="Tahukah kamu?"><Catatan>{lapis.sisi && c.sama.some(Boolean) && !lapis.simetri ? `${teks} Sisi dengan tanda garis yang sama berarti sama panjang.` : teks}</Catatan></Blok>
    </>
  );
};
const PanelGeo: React.FC = () => {
  const p = L.geo.use((s) => s.p);
  const c = hitungCiri(p);
  return (
    <>
      <Blok title={nama(p, c)} say={`${nama(p, c)}. ${catatan(p, c)}`}>
        <CiriBangun c={c} />
      </Blok>
      <Blok title="Coba ini"><Catatan>Tarik pin biru atau gagang putih di tengah sisi. Bisakah kamu membuat jajargenjang?</Catatan></Blok>
    </>
  );
};
const Koleksi: React.FC<{ maks: number; cara: Array<{ polis: Array<{ p: Poli; warna: string }>; teks: string }>; hapus: (i: number) => void }> = ({ maks, cara, hapus }) => (
  <Blok title="Koleksi Cara" say={cara.length ? cara.map((c, i) => `Cara ${i + 1}: ${c.teks}.`).join(' ') : undefined}>
    {Array.from({ length: maks }, (_, i) => {
      const c = cara[i];
      return (
        <div key={i} className="flex min-h-[86px] items-center gap-3 border-t border-slate-100 py-1.5 first:border-t-0">
          {c ? <Mini polis={c.polis} w={88} h={74} /> : <span className="flex h-[70px] w-[88px] shrink-0 items-center justify-center rounded-[8px] border-2 border-dashed border-slate-200 font-hand text-[24px] text-slate-300">{i + 1}</span>}
          <span className="min-w-0 flex-1 text-[14px] leading-snug text-slate-600">
            <b className="block text-[15px] text-slate-900">Cara {i + 1}</b>
            {c ? c.teks : 'belum ada'}
          </span>
          {c && (
            <button type="button" title={`Hapus cara ${i + 1}`} aria-label={`Hapus cara ${i + 1}`} onClick={() => hapus(i)} className="-mr-3 flex h-12 w-10 shrink-0 items-center justify-center rounded-[9px] text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
      );
    })}
  </Blok>
);
const PanelSusun: React.FC = () => {
  const s = L.susun.use((x) => x);
  const id = s.target[L.subSusun()];
  const cara = s.koleksi[id] ?? [];
  const maks = L.maksCara(id);
  return (
    <>
      <Koleksi maks={maks} cara={cara.map((c) => ({ polis: gambarSusun(c), teks: kalimatCara(c) }))} hapus={L.hapusCara} />
      <Blok title={cara.length > 1 ? 'Yang kutemukan' : 'Coba ini'}>
        <Catatan>{cara.length > 1 ? `Satu ${TARGET[id].nama.toLowerCase()} bisa disusun dengan ${cara.length} cara berbeda.` : 'Seret keping ke pola biru. Ketuk keping untuk memilih, lalu putar.'}</Catatan>
      </Blok>
    </>
  );
};
const PanelUrai: React.FC = () => {
  const s = L.urai.use((x) => x);
  const id = s.id[L.subUrai()];
  const cara = s.koleksi[id] ?? [];
  return (
    <>
      {s.cuts.length > 0 && (
        <Blok title="Hasil potongan" say={`${URAI[id].nama} terurai menjadi ${L.kalimatUrai(id, s.cuts)}.`}>
          <Catatan>1 {URAI[id].nama} = {L.kalimatUrai(id, s.cuts)}</Catatan>
        </Blok>
      )}
      <Koleksi maks={3} cara={cara.map((c) => ({ polis: gambarUrai(id, c), teks: L.kalimatUrai(id, c) }))} hapus={L.hapusUrai} />
      {!s.cuts.length && !cara.length && <Blok title="Coba ini"><Catatan>Tarik garis dari satu pin ke pin lain, atau ketuk garis bantu.</Catatan></Blok>}
    </>
  );
};
export const Panel: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  if (m === 'galeri') return sub === 'galeri' ? <PanelGaleri /> : <PanelPilah />;
  if (m === 'ciri') return sub === 'inspektor' ? <PanelInspektor /> : <PanelGeo />;
  return m === 'susun' ? <PanelSusun key={sub} /> : <PanelUrai key={sub} />;
};

/* ------------------------------------------------------------ dock */
const Putar: React.FC = () => (
  <>
    <Btn title="Putar 15° ke kiri" onClick={() => L.putarBangun(15)} className="!px-2"><RotateCcw className={ic} />15°</Btn>
    <Btn title="Putar 45° ke kanan" onClick={() => L.putarBangun(-45)} className="!px-2"><RotateCw className={ic} />45°</Btn>
  </>
);
const DockGaleri: React.FC = () => {
  const s = L.galeri.use((x) => x);
  return (
    <>
      <Pilihan<Keluarga> label="Keluarga" value={s.k} options={(Object.keys(KELUARGA) as Keluarga[]).map((k) => ({ id: k, label: KELUARGA[k].nama, ket: KELUARGA[k].ket }))} onChange={(k) => L.pilihKeluarga(k)} />
      {s.k === 'segibanyak' && <Segment value={s.teratur ? 1 : 0} options={[{ id: 1, label: 'Beraturan' }, { id: 0, label: 'Tak Beraturan' }]} onChange={(v) => L.pilihKeluarga('segibanyak', v === 1)} />}
      <Batas />
      <Putar />
      <Btn primary onClick={L.hitungSisi}><Hash className={ic} />Hitung Sisi</Btn>
    </>
  );
};
const LAPIS: Array<{ id: L.LapisId; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'sisi', label: 'Sisi', Icon: Ruler },
  { id: 'sejajar', label: 'Sejajar', Icon: ArrowRightLeft },
  { id: 'sudut', label: 'Sudut', Icon: Triangle },
  { id: 'simetri', label: 'Simetri', Icon: FlipHorizontal2 },
];
const Lapisan: React.FC = () => {
  const lapis = L.ciri.use((x) => x.lapis);
  return (
    <span className="flex gap-1" role="group" aria-label="Lapisan ciri">
      {LAPIS.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-pressed={lapis[id]} onClick={() => L.toggleLapis(id)} title={label} className={`flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-[14.5px] font-bold transition ${lapis[id] ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-500 hover:bg-slate-100'}`}>
          <Icon className={`${ic} max-[1240px]:hidden`} />
          {label}
        </button>
      ))}
    </span>
  );
};
const DockInspektor: React.FC = () => {
  const s = L.ciri.use((x) => x);
  const { garis, simetris } = L.garisLipat(bangun(s.id).p);
  return (
    <>
      <Pilihan<BangunId> label="Bangun" value={s.id} options={UJI.map((id) => ({ id, label: bangun(id).acak ? `${bangun(id).nama} Tak Beraturan` : bangun(id).nama }))} onChange={L.pilihUji} />
      <Lapisan />
      <Batas />
      <Putar />
      {s.lapis.simetri && garis.length > 1 && <Btn title={simetris ? 'Sumbu lain' : 'Garis lipat lain'} onClick={L.sumbuLain} className="!px-2">{(s.sumbu % garis.length) + 1}/{garis.length}</Btn>}
      <Btn primary onClick={L.lipatkan}><FlipHorizontal2 className={ic} />{s.lipat ? 'Buka' : 'Lipat'}</Btn>
    </>
  );
};
const DockGeo: React.FC = () => {
  const dari = L.geo.use((s) => s.dari);
  return (
    <>
      <Pilihan label="Mulai dari" value={dari} options={Object.entries(L.MULAI).map(([id, m]) => ({ id, label: m.nama }))} onChange={L.mulaiDari} />
      <Batas />
      <Lapisan />
    </>
  );
};
const DockSusun: React.FC<{ sub: L.SubSusun }> = ({ sub }) => {
  const s = L.susun.use((x) => x);
  const id = s.target[sub];
  const t = TARGET[id];
  const jadi = penuh(t, s.letak);
  return (
    <>
      <Pilihan<TargetId> label="Bangun target" value={id} options={(Object.keys(TARGET) as TargetId[]).filter((k) => TARGET[k].jenis === sub).map((k) => ({ id: k, label: TARGET[k].nama, ket: `${L.maksCara(k)} cara` }))} onChange={L.pilihTarget} />
      <Batas />
      <Btn title="Putar keping" onClick={L.putarKeping} glow={false} className={s.pilih ? '!text-[var(--mod)]' : ''}><RotateCcw className={ic} />{t.putar}°</Btn>
      {t.keping.some((k) => KEPING[k].balik) && <Btn title="Balik jajargenjang" onClick={L.balikKeping} className="!px-0"><FlipHorizontal2 className={ic} /></Btn>}
      <Btn title="Bantu 1 keping" disabled={jadi} onClick={L.bantuKeping}><Lightbulb className={ic} />Bantu</Btn>
      <Btn title="Kosongkan pola" disabled={!s.letak.length} onClick={L.kosongkanSusun} className="!px-0"><Eraser className={ic} /></Btn>
      <Btn primary glow={jadi} disabled={!jadi} onClick={L.simpanCara}><Save className={ic} />Simpan Cara</Btn>
    </>
  );
};
const DockUrai: React.FC<{ sub: L.SubUrai }> = ({ sub }) => {
  const s = L.urai.use((x) => x);
  const ada = s.cuts.length > 0;
  return (
    <>
      <Pilihan<UraiId> label="Bangun" value={s.id[sub]} options={URAIS.filter((k) => !!URAI[k].gabungan === (sub === 'gabungan')).map((k) => ({ id: k, label: URAI[k].nama }))} onChange={L.pilihUrai} />
      <Batas />
      <Btn title="Garis bantu" onClick={L.toggleBantu} className={s.bantu ? '!text-[var(--mod)]' : '!text-slate-400'}><Lightbulb className={ic} />Garis Bantu</Btn>
      <Btn title="Urungkan potongan" disabled={!ada} onClick={L.urungPotong} className="!px-0"><Undo2 className={ic} /></Btn>
      <Btn disabled={!ada} onClick={L.togglePisah}>{s.pisah ? <><Combine className={ic} />Rapatkan</> : <><Split className={ic} />Pisahkan</>}</Btn>
      <Btn primary disabled={!ada || !!s.gunting} onClick={L.simpanUrai}><Save className={ic} />Simpan Cara</Btn>
    </>
  );
};
export const Dock: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  if (m === 'galeri') return sub === 'galeri' ? <DockGaleri /> : <Btn primary onClick={L.kartuBaru}><Shuffle className={ic} />Bangun Baru</Btn>;
  if (m === 'ciri') return sub === 'inspektor' ? <DockInspektor /> : <DockGeo />;
  return m === 'susun' ? <DockSusun sub={sub as L.SubSusun} /> : <DockUrai sub={sub as L.SubUrai} />;
};
