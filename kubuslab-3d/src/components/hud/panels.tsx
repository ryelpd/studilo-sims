import React, { useEffect, useRef } from 'react';
import { ArrowLeftRight, Download, Eraser, Footprints, Layers, Move, Plus, Trash2 } from 'lucide-react';
import { useUi, type ModuleId } from '../../store/uiStore';
import * as S from '../../store/labStore';
import * as K from '../../math/kubus';
import * as P from '../../math/peta';
import { simpanLaporan } from '../scenes/laporan';
import { foto } from './foto';
import { gambarBangun, lukisTampak } from './gambar';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
const Kecil: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="pb-3 text-[12.5px] leading-snug text-slate-500">{children}</p>;
const warnaBentuk = (id: K.BentukId) => (p: K.P3) => K.WARNA[K.BENTUK[id].k.find(([x, y, z, w, h, d]) => p[0] >= x && p[0] < x + w && p[1] >= y && p[1] < y + h && p[2] >= z && p[2] < z + d)?.[6] ?? 'biru'].hex;
const simpanan = new Map<string, string>();
const gbr = (id: K.BentukId, warna?: string) => { const k = `${id}${warna}`; if (!simpanan.has(k)) simpanan.set(k, gambarBangun(K.titikBentuk(id), warna ?? warnaBentuk(id))); return simpanan.get(k)!; };
const Warna: React.FC<{ value: K.WarnaId | null; onChange: (w: K.WarnaId) => void }> = ({ value, onChange }) => (
  <div className="flex items-center" role="group" aria-label="Warna kubus">
    {K.SEMUA_WARNA.map((w) => (
      <button key={w} type="button" title={K.WARNA[w].nama} aria-label={K.WARNA[w].nama} aria-pressed={w === value} onClick={() => onChange(w)} className="flex h-16 w-[50px] items-center justify-center">
        <span className={`h-9 w-9 rounded-[8px] transition ${w === value ? 'ring-[3px] ring-[var(--mod)] ring-offset-2' : ''}`} style={{ background: K.WARNA[w].hex }} />
      </button>
    ))}
  </div>
);
const ALAT = [{ id: 'pasang' as const, label: <><Plus className={ic} />Pasang</>, title: 'Pasang kubus' }, { id: 'hapus' as const, label: <><Eraser className={ic} />Hapus</>, title: 'Hapus kubus' }];

/* ------------------------------------------------- 1 */
const Tersembunyi: React.FC = () => {
  const xray = useUi((s) => s.xray);
  const { n } = S.tembusStore.use((s) => s);
  return xray ? <Baris label="Tersembunyi dari sini" kuat>{n}</Baris> : null;
};
const PanelSusun: React.FC = () => {
  const s = S.susunStore.use((q) => q);
  const xray = useUi((q) => q.xray);
  const { semua, kini } = S.caraKini(s);
  const ps = s.ks.map((k) => k.p);
  const satu = K.satuKotak(ps);
  return (
    <>
      <Blok title={s.ks.length ? K.sebutBangun(ps) : 'Papan kosong'} say={S.kalimatSusun(s).replace(/×/g, 'kali').replace(/\+/g, 'tambah').replace('=', 'sama dengan')}>
        <Baris label="Kubus satuan" kuat>{s.ks.length}</Baris>
        {satu && s.ks.length > 1 && <><Baris label="Panjang × lebar × tinggi">{K.ukuran(satu)}</Baris><Baris label="Tiap lapis">{satu.u[0] * satu.u[2]} kubus</Baris><Baris label="Banyak lapis">{satu.u[1]}</Baris></>}
        <Tersembunyi />
        <Kecil>{xray ? 'Kubus yang bening terlihat dari sini. Yang tetap berwarna penuh tersembunyi di baliknya.' : 'Ketuk sisi kubus untuk menempelkan kubus baru. Putar bangunnya dengan menggeser meja.'}</Kecil>
      </Blok>
      {kini && (
        <Blok title="Uraikan bangun" say={`${kini.nama}. ${kini.bagian.map((k, i) => `${K.jenis(k)} ${K.huruf(i)}, ${K.volume(k)} kubus`).join('. ')}.`}>
          <div className="grid gap-1 pb-2">
            {semua.map((c, i) => (
              <button key={c.id} type="button" aria-pressed={c === kini} onClick={() => S.pilihCara(i)} className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-[10px] px-3 text-left text-[15px] font-bold transition ${c === kini ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
                {c.nama}<span className="text-[13px] font-semibold text-slate-500">{c.bagian.length} bagian</span>
              </button>
            ))}
          </div>
          {kini.bagian.map((k, i) => <Baris key={i} warna={K.WARNA_BAGIAN[i % 8]} label={`${K.jenis(k)} ${K.huruf(i)}: ${K.ukuran(k)}`}>{K.volume(k)}</Baris>)}
          <div className="mt-1 border-t border-slate-300 pt-1"><Baris label="Jumlah" kuat>{s.ks.length}</Baris></div>
          <Kecil>Cara memotongnya boleh berbeda. Jumlah kubus satuannya tetap sama.</Kecil>
        </Blok>
      )}
    </>
  );
};
const DockSusun: React.FC = () => {
  const s = S.susunStore.use((q) => q);
  const { semua, kini } = S.caraKini(s);
  return (
    <>
      <Pilihan<K.BentukId> label="Bentuk" value={s.bentuk} tampil={s.bentuk ? K.BENTUK[s.bentuk].nama.replace(/ × /g, '×') : 'Kreasiku'} options={K.PILIHAN_SUSUN.map((id) => ({ id, label: K.BENTUK[id].nama, gambar: gbr(id) }))} onChange={S.pilihBentuk} />
      <Segment<S.Alat> value={s.alat} options={ALAT} onChange={S.setAlat} />
      <Warna value={s.alat === 'pasang' ? s.warna : null} onChange={S.setWarna} />
      <label className={`flex h-16 flex-col justify-center gap-0.5 px-2 text-[13px] font-bold text-slate-600 ${kini ? '' : 'opacity-40'}`}>
        <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" />Uraikan Bangun</span>
        <input type="range" min={0} max={1} step={0.01} value={kini ? s.urai : 0} disabled={!kini} aria-label="Uraikan Bangun" onChange={(e) => S.setUrai(+e.target.value)} onPointerUp={S.bacaUrai} onKeyUp={S.bacaUrai} className="w-[150px] max-[1280px]:w-[110px]" />
      </label>
      <Btn title="Cara urai lain" className="!px-0" disabled={semua.length < 2} onClick={() => S.pilihCara((Math.min(s.cara, semua.length - 1) + 1) % semua.length)}><ArrowLeftRight className={ic} /></Btn>
      <Btn title="Kosongkan papan" className="!px-0" disabled={!s.ks.length} onClick={S.kosongkan}><Trash2 className={ic} /></Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const Gambar: React.FC<{ t: K.TampakId }> = ({ t }) => {
  const c = useRef<HTMLCanvasElement>(null);
  const { ks, sorot } = S.tampakStore.use((q) => q);
  const pandang = useUi((q) => q.pandang);
  const on = S.tampakDari(pandang) === t;
  const kini = sorot?.t === t ? sorot : null;
  useEffect(() => {
    const g = c.current!.getContext('2d')!;
    g.clearRect(0, 0, 340, 340);
    lukisTampak(g, ks, t, 5, 5, 55, kini);
  }, [ks, t, kini]);
  return (
    <button type="button" aria-pressed={on} aria-label={`${K.TAMPAK[t].nama}: ${on ? 'ketuk petaknya' : 'arahkan kamera'}`} className={`mb-2 w-full rounded-[12px] px-3 pb-3 pt-1.5 transition ${on ? 'bg-[var(--mod-tint)] ring-2 ring-[var(--mod)]' : 'bg-slate-50 hover:bg-slate-100'}`}
      onClick={(e) => {
        const r = c.current!.getBoundingClientRect();
        const [k, b] = [Math.floor(((e.clientX - r.left) / r.width) * 6), Math.floor(((e.clientY - r.top) / r.height) * 6)];
        if (on && e.detail && k >= 0 && b >= 0 && k < 6 && b < 6) S.sorotPetak(t, k, b); else S.lihatTampak(t);
      }}>
      <span className="flex items-center justify-between py-1 text-[14.5px] font-bold text-slate-800"><span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[3px]" style={{ background: K.TAMPAK[t].warna }} />{K.TAMPAK[t].nama}</span><span className="tabular-nums text-slate-500">{K.luasTampak(K.tampak(ks, t))}</span></span>
      <canvas ref={c} width={340} height={340} className="mx-auto h-[150px] w-[150px]" />
    </button>
  );
};
const PanelTampak: React.FC = () => {
  const s = S.tampakStore.use((q) => q);
  return (
    <Blok title="Tiga gambar" say="Ketuk satu gambar untuk melihat bangun lurus dari arah itu.">
      <Gambar t="depan" />
      <Gambar t="atas" />
      <Gambar t={s.sisi} />
      <Baris label="Kubus satuan" kuat>{s.ks.length}</Baris>
      <Tersembunyi />
      <Kecil>Ketuk satu gambar untuk melihat lurus dari arah itu, lalu ketuk petaknya: berapa kubus yang berbaris di baliknya? Garis tebal menandai bagian yang lebih jauh atau lebih dekat.</Kecil>
    </Blok>
  );
};
const DockTampak: React.FC = () => {
  const s = S.tampakStore.use((q) => q);
  return (
    <>
      <Pilihan<K.BentukId | 'kreasi'> label="Bangun gabungan" value={s.bentuk} tampil={s.bentuk ? undefined : 'Kreasiku'} options={[...K.PILIHAN_TAMPAK.map((id) => ({ id, label: K.BENTUK[id].nama, gambar: gbr(id) }))]} onChange={S.pilihBentukTampak} />
      <Segment<S.Alat> value={s.alat} options={ALAT} onChange={S.setAlatTampak} />
      <span className="whitespace-nowrap pl-2 text-[13px] font-bold leading-tight text-slate-500 max-[900px]:hidden">Samping<br />dari</span>
      <Segment<'kiri' | 'kanan'> value={s.sisi} options={[{ id: 'kiri', label: 'Kiri', title: 'Samping kiri' }, { id: 'kanan', label: 'Kanan', title: 'Samping kanan' }]} onChange={S.setSisi} />
      <Btn title="Pakai bangun dari Konstruksi & Urai" onClick={() => S.pilihBentukTampak('kreasi')}><Layers className={ic} />Kreasiku</Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const Tempat: React.FC<{ l: P.LokasiId; on: boolean; onClick: () => void }> = ({ l, on, onClick }) => {
  const p = S.petaStore.use((q) => q.tata[l]);
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-[52px] w-full items-center gap-2.5 rounded-[10px] px-2 text-left text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
      <img src={foto(`t-${l}`)} alt="" draggable={false} className="h-11 w-14 object-contain" />
      <span className="flex-1">{P.LOKASI[l].nama}</span>
      <span className="tabular-nums">{P.notasi(p)}</span>
    </button>
  );
};
const PanelPeta: React.FC = () => {
  const s = S.petaStore.use((q) => q);
  const r = s.mode === 'rute' ? S.ruteKini(s) : null;
  return (
    <>
      {s.mode === 'rute' ? (
        <Blok title="Jalur" say={r ? `Dari ${P.LOKASI[s.dari!].nama} ke ${P.LOKASI[s.ke!].nama}: ${r.kalimat}.` : 'Ketuk dua lokasi.'}>
          <Baris label="Dari">{s.dari ? `${P.LOKASI[s.dari].nama} ${P.notasi(s.tata[s.dari])}` : '…'}</Baris>
          <Baris label="Ke">{s.ke ? `${P.LOKASI[s.ke].nama} ${P.notasi(s.tata[s.ke])}` : '…'}</Baris>
          {r && <><Baris label={r.dx < 0 ? 'Ke kiri' : 'Ke kanan'} warna="#3f7fd0">{Math.abs(r.dx)} petak</Baris><Baris label={r.dy < 0 ? 'Ke bawah' : 'Ke atas'} warna="#b9791a">{Math.abs(r.dy)} petak</Baris><Baris label="Semua langkah" kuat>{r.langkah}</Baris></>}
          <Kecil>Mendatar dulu atau tegak dulu, jumlah langkahnya sama.</Kecil>
        </Blok>
      ) : (
        <Blok title={s.petak ? `Petak ${P.notasi(s.petak)}` : 'Petak'} say={S.kalimatPeta(s)}>
          {s.petak && <><Baris label="Huruf di bawah" warna="#3f7fd0">{P.KOLOM[s.petak[0]]}</Baris><Baris label="Angka di samping" warna="#f2b52d">{s.petak[1]}</Baris></>}
          <Catatan>Sebut <b>huruf dulu, lalu angka</b>. Ikuti pita biru ke bawah dan pita kuning ke kiri.</Catatan>
        </Blok>
      )}
      <Blok title="Tempat">
        <div className="grid gap-1 pb-3">{P.SEMUA_LOKASI.map((l) => <Tempat key={l} l={l} on={s.mode === 'rute' ? l === s.dari || l === s.ke : l === s.lokasi} onClick={() => (s.mode === 'rute' ? S.ketukPetak(s.tata[l]) : S.cariLokasi(l))} />)}</div>
      </Blok>
    </>
  );
};
const DockPeta: React.FC = () => {
  const s = S.petaStore.use((q) => q);
  const r = S.ruteKini(s);
  const jalan = s.langkah >= 0 && !!r && s.langkah < r.langkah;
  return (
    <>
      <Segment<S.PetaState['mode']> value={s.mode} options={[{ id: 'baca', label: 'Baca Petak' }, { id: 'rute', label: 'Cari Jalur' }]} onChange={S.setModePeta} />
      {s.mode === 'baca' ? (
        <>
          <Pilihan<P.LokasiId> label="Tempat" value={s.lokasi} tampil={s.lokasi ? undefined : 'Pilih tempat'} options={P.SEMUA_LOKASI.map((id) => ({ id, label: P.LOKASI[id].nama, gambar: foto(`t-${id}`) }))} onChange={S.cariLokasi} />
          <Btn primary disabled={!s.lokasi} onClick={S.mulaiPindah}><Move className={ic} />{s.pindah ? 'Batal pindah' : 'Pindahkan'}</Btn>
        </>
      ) : (
        <>
          <Segment<P.Urutan> value={s.urutan} options={[{ id: 'datar', label: 'Mendatar dulu' }, { id: 'tegak', label: 'Tegak dulu' }]} onChange={S.setUrutan} />
          <Btn primary disabled={!r || jalan} onClick={S.jalankan}><Footprints className={ic} />Jalan!</Btn>
        </>
      )}
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelKota: React.FC = () => {
  const s = S.kotaStore.use((q) => q);
  const n = s.gedung.map((g) => S.titikGedung(g, s.kreasi).length);
  return (
    <Blok title="Kota Mini" say={s.gedung.map((g, i) => `Bangunan ${i + 1} di petak ${P.ucapPetak(g.petak)}, ${n[i]} kubus`).join('. ')}>
      <div className="grid gap-1.5 pb-2">
        {s.gedung.map((g, i) => {
          const c = K.uraiSingkat(S.titikGedung(g, s.kreasi));
          const satu = K.satuKotak(S.titikGedung(g, s.kreasi));
          return (
            <button key={i} type="button" aria-pressed={i === s.pilih} onClick={() => S.pilihGedung(i)} className={`flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition ${i === s.pilih ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
              <img src={gambarBangun(S.titikGedung(g, s.kreasi), K.WARNA[g.warna].hex)} alt="" className="h-14 w-14 object-contain" />
              <span className="flex-1 text-[15px] font-bold leading-tight">{S.namaGedung(g)}<span className="block pt-0.5 text-[13px] font-semibold text-slate-500">{n[i]} kubus{satu ? ' satuan' : ' · '}{satu ? '' : `gabungan ${c.length} bagian`}</span></span>
              <span className="text-[17px] font-bold tabular-nums">{P.notasi(g.petak)}</span>
            </button>
          );
        })}
      </div>
      <Baris label="Semua kubus" kuat>{n.reduce((a, b) => a + b, 0)}</Baris>
      <Catatan>Lihat kotamu dari depan, atas, dan samping. Ketiganya ikut masuk ke laporan.</Catatan>
      <Btn primary className="mb-3 w-full" onClick={() => void simpanLaporan()}><Download className={ic} />Simpan Laporan (PNG)</Btn>
    </Blok>
  );
};
const DockKota: React.FC = () => {
  const s = S.kotaStore.use((q) => q);
  const g = s.gedung[s.pilih];
  return (
    <>
      <span className="whitespace-nowrap pl-3 pr-1 text-[13px] font-bold text-slate-500 max-[900px]:hidden">Bangunan</span>
      <Segment<number> value={s.pilih} options={[0, 1, 2].map((id) => ({ id, label: String(id + 1), title: `Bangunan ${id + 1}` }))} onChange={S.pilihGedung} />
      <Pilihan<K.BentukId | 'kreasi'> label="Bentuk" value={g.bentuk} options={[...K.PILIHAN_KOTA.map((id) => ({ id, label: K.BENTUK[id].nama, gambar: gbr(id, K.WARNA[g.warna].hex) })), { id: 'kreasi' as const, label: 'Kreasiku', gambar: gambarBangun((s.kreasi.length ? s.kreasi : S.susunStore.get().ks.map((k) => k.p)), K.WARNA[g.warna].hex) }]} onChange={S.bentukGedung} />
      <Warna value={g.warna} onChange={S.warnaGedung} />
      <Btn primary title="Simpan Kartu Laporan Arsitek" onClick={() => void simpanLaporan()}><Download className={ic} /><span className="max-[1100px]:hidden">Simpan Kartu</span></Btn>
    </>
  );
};

const PANEL: Record<ModuleId, React.FC> = { susun: PanelSusun, tampak: PanelTampak, peta: PanelPeta, kota: PanelKota };
const DOCK: Record<ModuleId, React.FC> = { susun: DockSusun, tampak: DockTampak, peta: DockPeta, kota: DockKota };
export const Panel: React.FC = () => { const P0 = PANEL[useUi((s) => s.activeModule)]; return <P0 />; };
export const Dock: React.FC = () => { const D0 = DOCK[useUi((s) => s.activeModule)]; return <D0 />; };
