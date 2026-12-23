import React from 'react';
import { Check, ClipboardPen, FileText, Link2, Play, RefreshCw, Slice, Sprout, Undo2 } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';
import { getUi, setModule, setSub, useUi, MODULES } from '../../store/uiStore';
import * as N from '../../math/nusantara';
import * as L from '../../store/labStore';
import { GAMBAR, simpanLaporan } from '../scenes/laporan';
import { DEKAT } from '../scenes/PetaScene';
import { jepret } from '../three/Ruang';

/* The notebook: what is happening and why. The dock: the actions of this activity. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200 max-[1100px]:mx-0" />;
const isian = 'w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[15px] text-slate-800 outline-none focus:border-[var(--mod)]';
const Gb: React.FC<{ id: string; s?: number }> = ({ id, s = 34 }) => <img src={GAMBAR(id)} alt="" draggable={false} style={{ width: s, height: s }} className="shrink-0 object-contain" />;
const Kemajuan: React.FC<{ label: string; n: number; dari: number }> = ({ label, n, dari }) => (
  <>
    <Baris label={label} kuat>{n} dari {dari}</Baris>
    <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--mod)] transition-all" style={{ width: `${(100 * n) / dari}%` }} /></div>
  </>
);
const Butir: React.FC<{ judul: string; children: React.ReactNode }> = ({ judul, children }) => <p className="py-1 text-[15px] leading-snug text-slate-700"><b className="text-slate-900">{judul}:</b> {children}</p>;

/* ------------------------------------------------------------ notebook */
const Lencana: React.FC<{ warna: string; children: React.ReactNode }> = ({ warna, children }) => <span className="mb-1 mr-1.5 inline-block rounded-full px-3 py-0.5 text-[14px] font-bold text-white" style={{ background: warna }}>{children}</span>;
const PanelTiga: React.FC<{ t: 'gen' | 'jenis' }> = ({ t }) => {
  const { id, pilih, sama } = (t === 'gen' ? L.gen : L.jenis).use((s) => s);
  const q = N.TIGA[id];
  const a = pilih === null ? null : q.isi[pilih];
  return (
    <>
      <Blok title={N.TINGKAT[t].nama} say={`${N.TINGKAT[t].kata} ${sama ? q.sama : q.kata}`}>
        <Catatan>{N.TINGKAT[t].kata}</Catatan>
        <Butir judul={sama ? 'Yang sama' : 'Yang berbeda'}>{sama ? q.sama : q.kata}</Butir>
      </Blok>
      {a ? (
        <Blok title={a.nama} say={`${a.nama}. ${a.info.map(([k, v]) => `${k}: ${v}.`).join(' ')}`}>{a.info.map(([k, v]) => <Butir key={k} judul={k}>{v}</Butir>)}</Blok>
      ) : (
        <Blok title="Bandingkan">{q.isi.map((x) => <Butir key={x.id} judul={x.pendek}>{x.beda.toLowerCase()}</Butir>)}<Catatan>Ketuk satu piring untuk membaca ciri lengkapnya.</Catatan></Blok>
      )}
      {t === 'gen' ? <Blok title="Apa itu gen?" say="Gen adalah pembawa sifat di dalam tubuh makhluk hidup."><Catatan>Gen adalah pembawa sifat di dalam tubuh makhluk hidup. Gen menentukan warna, bentuk, dan rasa.</Catatan></Blok> : <Blok title="Perlu diingat"><Catatan>Ukuran di piring sudah disesuaikan supaya mudah dibandingkan.</Catatan></Blok>}
    </>
  );
};
const PanelGen: React.FC = () => <PanelTiga t="gen" />;
const PanelJenis: React.FC = () => <PanelTiga t="jenis" />;
const PanelEko: React.FC = () => {
  const { id, pilih } = L.eko.use((s) => s);
  const e = N.EKO[id];
  const p = e.isi.find((x) => x.id === pilih);
  const h = L.hubunganDari(id, pilih);
  return (
    <>
      <Blok title={e.nama} say={`${e.nama}. ${e.ciri}`}><Catatan>{e.ciri}</Catatan><Butir judul="Contoh">{e.contoh}</Butir></Blok>
      <Blok title={p ? p.nama : 'Saling membutuhkan'} say={h.map((x) => x.kata).join(' ')}>
        {p && <Lencana warna={p.hidup ? '#2f7a3c' : '#26609a'}>{p.hidup ? 'Makhluk hidup' : 'Benda tak hidup'}</Lencana>}
        {h.length ? h.map((x) => <p key={x.kata} className="flex gap-2 py-1 text-[15px] leading-snug text-slate-700"><Link2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b4632b]" />{x.kata}</p>) : <Catatan>{p!.nama} dibutuhkan semua makhluk hidup di sini.</Catatan>}
      </Blok>
      <Blok title={N.TINGKAT.ekosistem.nama}><Catatan>{N.TINGKAT.ekosistem.kata}</Catatan></Blok>
    </>
  );
};
const PanelAtlas: React.FC = () => {
  const { saring, pilih, temu } = L.atlas.use((s) => s);
  const garis = useUi((s) => s.garis);
  const h = pilih ? N.HAYATI[pilih] : null;
  const w = saring === 'semua' ? null : N.WILAYAH[saring];
  return (
    <>
      {h ? (
        <Blok title={h.nama} say={`${h.nama}, dari ${h.asal}. Habitat: ${h.habitat}. ${h.ciri} ${N.STATUS[h.status].nama}. ${h.jaga}`}>
          <div className="flex items-center gap-3 pb-1"><Gb id={`hayati:${pilih}`} s={84} /><div><Lencana warna={N.WILAYAH[h.wilayah].tinta}>{N.WILAYAH[h.wilayah].nama}</Lencana><Lencana warna={N.STATUS[h.status].warna}>{N.STATUS[h.status].nama}</Lencana></div></div>
          <Butir judul="Asal">{h.asal}</Butir>
          <Butir judul="Habitat">{h.habitat}</Butir>
          <Butir judul="Ciri khas">{h.ciri}</Butir>
          <Butir judul="Cara menjaga">{h.jaga}</Butir>
        </Blok>
      ) : w ? (
        <Blok title={w.nama} say={`${w.nama}. ${w.pulau}. ${w.kata}`}><Lencana warna={w.tinta}>{w.sebut}</Lencana><Butir judul="Pulau">{w.pulau}</Butir><Catatan>{w.kata}</Catatan></Blok>
      ) : (
        <Blok title="Tiga wilayah" say={N.WILAYAH_ID.map((i) => `${N.WILAYAH[i].nama}. ${N.WILAYAH[i].kata}`).join(' ')}>
          {N.WILAYAH_ID.map((i) => <div key={i} className="flex gap-2.5 py-1 text-[15px] leading-snug text-slate-700"><span className="mt-0.5 h-4 w-4 shrink-0 rounded-full" style={{ background: N.WILAYAH[i].warna }} /><span><b className="text-slate-900">{N.WILAYAH[i].nama.replace('Wilayah ', '')} ({N.WILAYAH[i].sebut}):</b> {N.WILAYAH[i].pulau}</span></div>)}
        </Blok>
      )}
      {!h && garis && <Blok title="Dua garis" say={`${N.GARIS.wallace.kata} ${N.GARIS.weber.kata}`}><Catatan>{N.GARIS.wallace.kata}</Catatan><Catatan>{N.GARIS.weber.kata}</Catatan></Blok>}
      <Blok title="Atlasku"><Kemajuan label="Sudah ditemui" n={temu.length} dari={N.HAYATI_ID.length} />{!h && <Catatan>Hewan ini dibuat jauh lebih besar dari ukuran petanya.</Catatan>}</Blok>
    </>
  );
};
const PanelSda: React.FC = () => {
  const { pilih, temu } = L.sda.use((s) => s);
  const s = pilih ? N.SDA[pilih] : null;
  return (
    <>
      {s ? (
        <Blok title={s.nama} say={`${s.nama}. Contoh daerah: ${s.di!.nama}. Gunanya: ${s.guna}. ${s.kataPulih}`}>
          <div className="flex items-center gap-3 pb-1"><Gb id={`sda:${pilih}`} s={80} /><div><Lencana warna={s.pulih ? '#2f7a3c' : '#b4632b'}>{s.pulih ? 'Dapat diperbarui' : 'Tidak dapat diperbarui'}</Lencana><Lencana warna="#4a6078">{s.hayati ? 'Hayati' : 'Non-hayati'}</Lencana></div></div>
          <Butir judul="Contoh daerah">{s.di!.nama}</Butir>
          <Butir judul="Gunanya">{s.guna}</Butir>
          <Catatan>{s.kataPulih}</Catatan>
        </Blok>
      ) : (
        <Blok title="Sumber daya alam" say="Sumber daya alam adalah semua yang disediakan alam dan berguna bagi manusia."><Catatan>Sumber daya alam adalah semua yang disediakan alam dan berguna bagi manusia. Tiap daerah punya kekayaan yang berbeda.</Catatan></Blok>
      )}
      <Blok title="Penjelajahanku"><Kemajuan label="Sudah dibuka" n={temu.length} dari={N.SDA_PETA.length} /></Blok>
      <Blok title="Perlu diingat"><Catatan>Peta ini memberi satu contoh tempat untuk tiap kekayaan alam. Padi, ikan, air, dan sinar matahari ada di banyak daerah lain.</Catatan></Blok>
    </>
  );
};
const PanelPilah: React.FC = () => {
  const { aturan, kini, jalan, letak, kata } = L.pilah.use((s) => s);
  const a = N.ATURAN[aturan];
  const l = letak[aturan];
  const baca = jalan ? 'Perhatikan piring uji di tengah…' : kata || 'Pilih satu benda. Piring uji akan memperlihatkan apa yang terjadi.';
  return (
    <>
      <Blok title={kini ? N.SDA[kini].nama : a.tanya} say={baca}><Catatan>{baca}</Catatan></Blok>
      <Blok title={`Pilah: ${a.nama.toLowerCase()}`}>
        <Kemajuan label="Sudah dikelompokkan" n={l.length} dari={N.PILAH_ID.length} />
        {(['ya', 'tidak'] as const).map((x) => { const isi = l.filter((i) => N.laciSda(aturan, i) === x); return <Butir key={x} judul={a.laci[x].nama}>{isi.length ? isi.map((i) => N.SDA[i].nama.toLowerCase()).join(', ') : 'belum ada'}</Butir>; })}
      </Blok>
      <Blok title="Hemat, ya">{aturan === 'pulih' ? <Catatan>Yang dapat diperbarui pun bisa rusak kalau dipakai berlebihan. Tanam lagi pohon yang ditebang, dan jaga air tetap bersih.</Catatan> : <Catatan>Hayati berarti berasal dari makhluk hidup, yaitu tumbuhan dan hewan.</Catatan>}</Blok>
    </>
  );
};
const PanelBentang: React.FC = () => {
  const { id, pilih, temu } = L.bentang.use((s) => s);
  const b = N.BENTANG[id];
  const t = b.isi.find((x) => x.id === pilih);
  const u = L.usahaTemu(temu);
  return (
    <>
      {t ? (
        <Blok title={t.siapa} say={`${t.siapa}. Bidang ${N.USAHA[t.usaha].nama}. ${N.USAHA[t.usaha].arti} ${t.kata}`}>
          <Lencana warna="#4a6078">{N.USAHA[t.usaha].nama}</Lencana>
          <Catatan>{N.USAHA[t.usaha].arti}</Catatan>
          <Butir judul="Mengapa di sini">{t.kata}</Butir>
        </Blok>
      ) : (
        <Blok title={b.nama} say={`${b.nama}. ${b.ciri}`}><Catatan>{b.ciri}</Catatan><Catatan>Alam di sekitar kita memengaruhi pekerjaan penduduknya.</Catatan></Blok>
      )}
      <Blok title="Delapan jenis usaha">
        <Kemajuan label="Sudah ditemui" n={u.length} dari={N.USAHA_ID.length} />
        <div className="grid grid-cols-2 gap-x-2 pb-1">{N.USAHA_ID.map((i) => <span key={i} className={`flex items-center gap-1.5 py-0.5 text-[14px] ${u.includes(i) ? 'font-bold text-slate-900' : 'text-slate-500'}`}>{u.includes(i) ? <Check className="h-4 w-4 shrink-0 text-[var(--mod)]" /> : <span className="h-4 w-4 shrink-0 rounded-full border border-slate-300" />}{N.USAHA[i].nama}</span>)}</div>
      </Blok>
    </>
  );
};
const PanelRantai: React.FC = () => {
  const { id, isi, langkah } = L.rantai.use((s) => s);
  const k = N.KOMODITAS[id];
  return (
    <>
      <Blok title={k.nama} say={N.TAHAP_ID.map((t) => `${N.TAHAP[t].nama}, ${N.TAHAP[t].arti}.`).join(' ')}>
        {N.TAHAP_ID.map((t, i) => { const on = isi[id].includes(t); return (
          <div key={t} className={`mb-1.5 rounded-[10px] px-2.5 py-1.5 ${langkah === i + 1 ? 'bg-[var(--mod-tint)]' : ''}`}>
            <p className="text-[15px] font-bold" style={{ color: N.TAHAP[t].tinta }}>{i + 1}. {N.TAHAP[t].nama}</p>
            <p className="text-[14.5px] leading-snug text-slate-700">{on ? k.tahap[t].kata : `${N.TAHAP[t].arti.replace(/^./, (c) => c.toUpperCase())}. Siapa yang cocok?`}</p>
          </div>
        ); })}
      </Blok>
      <Blok title="Kalau terputus?"><Catatan>Tanpa distribusi, barang menumpuk di tempat asalnya dan pembeli tidak mendapatkannya.</Catatan></Blok>
    </>
  );
};
const PanelLaporan: React.FC = () => {
  const { penulis, simpul, isi } = L.laporan.use((s) => s);
  return (
    <>
      <Blok title="Laporanku">
        <label className="block pb-2 text-[14px] font-semibold text-slate-600">Nama<input className={`${isian} mt-1 h-12`} maxLength={40} value={penulis} onChange={(e) => L.laporan.set({ penulis: e.target.value })} /></label>
        <label className="block pb-2 text-[14px] font-semibold text-slate-600">Kesimpulanku<textarea className={`${isian} mt-1 min-h-28 resize-none py-2 leading-snug`} maxLength={260} placeholder="Kekayaan alam Indonesia perlu dijaga karena…" value={simpul} onChange={(e) => L.laporan.set({ simpul: e.target.value })} /></label>
      </Blok>
      <Blok title="Catatan kegiatan">
        {MODULES.map((m) => (
          <button key={m.id} type="button" onClick={() => { if (m.id === 'ekonomi') setSub('bentang'); else setModule(m.id); }} className="flex h-12 w-full items-center justify-between rounded-[10px] px-2 text-left text-[15px] font-semibold text-slate-700 hover:bg-slate-100">
            {m.label}{isi[m.id] ? <Check className="h-5 w-5 text-[var(--mod)]" /> : <span className="text-[13.5px] text-slate-500">Buka</span>}
          </button>
        ))}
      </Blok>
    </>
  );
};
const PANEL: Record<string, React.FC> = { gen: PanelGen, jenis: PanelJenis, ekosistem: PanelEko, atlas: PanelAtlas, peta: PanelSda, pilah: PanelPilah, bentang: PanelBentang, rantai: PanelRantai, laporan: PanelLaporan };
export const Panel: React.FC = () => {
  const P = PANEL[useUi((s) => s.sub[s.activeModule])] ?? PanelGen;
  return <P />;
};

/* ------------------------------------------------------------ dock */
function Deret<T extends string>({ value, options, onChange, kecil, beres }: { value: T | null; options: Array<{ id: T; label: string; gb: string }>; onChange: (v: T) => void; kecil?: boolean; beres?: (v: T) => boolean }) {
  return (
    <div className="flex gap-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" title={o.label} aria-label={o.label} aria-pressed={o.id === value} onClick={() => onChange(o.id)} className={`relative flex h-14 ${kecil ? 'w-12' : 'w-14'} items-center justify-center rounded-[10px] transition max-[1100px]:w-12 ${o.id === value ? 'bg-[var(--mod-tint)] ring-2 ring-[var(--mod)]' : 'hover:bg-slate-100'}`}>
          <Gb id={o.gb} s={kecil ? 36 : 42} />
          {beres?.(o.id) && <Check className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full bg-[var(--mod)] p-0.5 text-white" />}
        </button>
      ))}
    </div>
  );
}
/** Which part of the table goes into the report. */
const BIDIK: Record<string, [[number, number, number], number]> = { gen: [[0, 1.6, 0], 18.4], jenis: [[0, 2.2, 0], 18.4], ekosistem: [[0, 2.5, 0], 13], atlas: [[0, 0.3, 0], 24], peta: [[0, 0.3, 0], 24], pilah: [[0, 0.8, -0.6], 20], bentang: [[0, 1.5, 0.3], 21], rantai: [[0, 1.4, -0.4], 20.4] };
const Catat: React.FC = () => (
  <Btn title="Catat ke Laporanku" onClick={() => { const u = getUi(); const z = u.activeModule === 'atlas' ? DEKAT[L.atlas.get().saring] : undefined; void (z ? jepret(z.at, z.w) : jepret(...BIDIK[u.sub[u.activeModule]])).then(L.simpanCatatan); }}><ClipboardPen className={ic} /><span className="max-[1100px]:hidden">Catat</span></Btn>
);
const DockTiga: React.FC<{ t: 'gen' | 'jenis' }> = ({ t }) => {
  const { id, sama, buka } = (t === 'gen' ? L.gen : L.jenis).use((s) => s);
  const pilihan = (Object.keys(N.TIGA) as N.TigaId[]).filter((i) => N.TIGA[i].tingkat === t);
  return (
    <>
      <Deret value={id} options={pilihan.map((i) => ({ id: i, label: N.TIGA[i].nama, gb: N.TIGA[i].gambar }))} onChange={(i) => L.gantiTiga(t, i)} />
      <Batas />
      <Segment value={sama ? 'sama' : 'beda'} options={[{ id: 'beda', label: 'Yang berbeda' }, { id: 'sama', label: 'Yang sama' }]} onChange={(v) => L.setSama(t, v === 'sama')} />
      {t === 'gen' && <><Batas /><Btn primary onClick={() => L.setBuka(!buka)}>{buka ? <><Undo2 className={ic} />{id === 'mangga' ? 'Utuh lagi' : 'Lihat tanaman'}</> : id === 'mangga' ? <><Slice className={ic} />Belah</> : <><Sprout className={ic} />Lihat beras</>}</Btn></>}
      <Catat />
    </>
  );
};
const DockGen: React.FC = () => <DockTiga t="gen" />;
const DockJenis: React.FC = () => <DockTiga t="jenis" />;
const DockEko: React.FC = () => {
  const { id, lihat } = L.eko.use((s) => s);
  return (
    <>
      <Deret value={id} options={N.EKO_ID.map((i) => ({ id: i, label: N.EKO[i].nama, gb: `tempat:${i}` }))} onChange={L.gantiEko} />
      <Batas />
      <Segment value={lihat} options={[{ id: 'hidup', label: 'Makhluk hidup' }, { id: 'tak', label: 'Tak hidup' }, { id: 'hubungan', label: 'Hubungan' }]} onChange={L.setLihat} />
      <Catat />
    </>
  );
};
const DockAtlas: React.FC = () => {
  const { saring, pilih, temu } = L.atlas.use((s) => s);
  return (
    <>
      <Segment value={saring} options={[{ id: 'semua', label: 'Semua' }, ...N.WILAYAH_ID.map((w) => ({ id: w, label: N.WILAYAH[w].nama.replace('Wilayah ', ''), title: N.WILAYAH[w].nama }))]} onChange={L.setSaring} />
      {saring !== 'semua' && <><Batas /><Deret kecil value={pilih} options={N.hayatiDi(saring).map((i) => ({ id: i, label: N.HAYATI[i].nama, gb: `hayati:${i}` }))} beres={(i) => temu.includes(i)} onChange={L.pilihHayati} /></>}
      <Batas />
      <Catat />
    </>
  );
};
const DockSda: React.FC = () => {
  const { pilih, temu } = L.sda.use((s) => s);
  return (
    <>
      <Deret kecil value={pilih} options={N.SDA_PETA.map((i) => ({ id: i, label: N.SDA[i].nama, gb: `sda:${i}` }))} beres={(i) => temu.includes(i)} onChange={L.pilihSda} />
      <Batas />
      <Catat />
    </>
  );
};
const DockPilah: React.FC = () => {
  const { aturan, kini, jalan, letak, teruji } = L.pilah.use((s) => s);
  const siap = !!kini && !jalan && !letak[aturan].includes(kini) && teruji[aturan].includes(kini);
  const a = N.ATURAN[aturan].laci;
  return (
    <>
      <Segment value={aturan} options={(['pulih', 'asal'] as const).map((i) => ({ id: i, label: N.ATURAN[i].nama }))} onChange={L.setAturan} />
      <Batas />
      {kini && <Gb id={`sda:${kini}`} s={42} />}
      <Btn disabled={!siap} onClick={() => L.taruhSda(kini!, 'ya')}><span className="h-3.5 w-3.5 rounded-full bg-[#3f8f56]" />{a.ya.pendek}</Btn>
      <Btn disabled={!siap} onClick={() => L.taruhSda(kini!, 'tidak')}><span className="h-3.5 w-3.5 rounded-full bg-[#b4632b]" />{a.tidak.pendek}</Btn>
      <Btn title="Uji lagi" disabled={!kini || jalan} className="!px-0" onClick={() => L.ujiSda(kini!)}><RefreshCw className={ic} /></Btn>
      <Catat />
    </>
  );
};
const DockBentang: React.FC = () => {
  const { id, pilih, temu } = L.bentang.use((s) => s);
  return (
    <>
      <Deret value={id} options={N.BENTANG_ID.map((i) => ({ id: i, label: N.BENTANG[i].nama, gb: `tempat:${i}` }))} onChange={L.gantiBentang} />
      <Batas />
      <Deret kecil value={pilih} options={N.BENTANG[id].isi.map((t) => ({ id: t.id, label: t.nama, gb: t.gambar }))} beres={(t) => temu.includes(`${id}.${t}`)} onChange={L.pilihTempat} />
      <Batas />
      <Catat />
    </>
  );
};
const DockRantai: React.FC = () => {
  const { id, isi, jalan, selesai } = L.rantai.use((s) => s);
  const n = isi[id].length;
  return (
    <>
      <Deret value={id} options={N.KOMODITAS_ID.map((i) => ({ id: i, label: N.KOMODITAS[i].nama, gb: N.KOMODITAS[i].gambar }))} beres={(i) => selesai.includes(i)} onChange={L.gantiKomoditas} />
      <Batas />
      <Btn primary disabled={n < 3 || jalan} glow={n === 3 && !selesai.includes(id)} onClick={L.jalankan}><Play className={ic} />{selesai.includes(id) ? 'Jalankan lagi' : 'Jalankan'}</Btn>
      <Btn title="Susun ulang rantai ini" disabled={!n || jalan} onClick={L.ulangRantai}><Undo2 className={ic} /><span className="max-[1100px]:hidden">Susun ulang</span></Btn>
      <Catat />
    </>
  );
};
const DockLaporan: React.FC = () => {
  const n = L.laporan.use((s) => Object.keys(s.isi).length);
  return (
    <>
      <span className="px-4 text-[15px] font-semibold text-slate-600">{n} dari 4 kegiatan tercatat</span>
      <Btn primary disabled={!n} onClick={() => void simpanLaporan()}><FileText className={ic} />Simpan Kartu (PNG)</Btn>
    </>
  );
};
const DOCK: Record<string, React.FC> = { gen: DockGen, jenis: DockJenis, ekosistem: DockEko, atlas: DockAtlas, peta: DockSda, pilah: DockPilah, bentang: DockBentang, rantai: DockRantai, laporan: DockLaporan };
export const Dock: React.FC = () => {
  const K = DOCK[useUi((s) => s.sub[s.activeModule])] ?? DockGen;
  return <K />;
};
