import React from 'react';
import { ArrowLeft, ArrowRight, Check, ClipboardPen, CloudRain, FileText, Footprints, Lightbulb, Magnet, Play, Presentation, RefreshCw, Sun, Trash2, Undo2, Waves, Wind } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';
import { setModule, setSub, setUi, useUi } from '../../store/uiStore';
import * as E from '../../math/gaya';
import * as L from '../../store/labStore';
import { GAMBAR, simpanLaporan } from '../scenes/laporan';
import { setTekan } from '../scenes/PengaruhScene';

/* The notebook: what is happening and why. The dock: the actions of this activity. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200 max-[1100px]:mx-0" />;
const isian = 'w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[15px] text-slate-800 outline-none focus:border-[var(--mod)]';
const Titik: React.FC<{ j: E.Jenis }> = ({ j }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white px-2.5 py-0.5 text-[14px] font-bold" style={{ borderColor: E.GAYA[j].warna, color: E.GAYA[j].tinta }}>
    <span className="h-3 w-3 rounded-full" style={{ background: E.GAYA[j].warna }} />
    {E.GAYA[j].nama}
  </span>
);
const Kemajuan: React.FC<{ label: string; n: number; dari: number }> = ({ label, n, dari }) => (
  <>
    <Baris label={label} kuat>{n} dari {dari}</Baris>
    <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--mod)] transition-all" style={{ width: `${(100 * n) / dari}%` }} /></div>
  </>
);
const Gb: React.FC<{ id: string; s?: number }> = ({ id, s = 34 }) => <img src={GAMBAR(id)} alt="" draggable={false} style={{ width: s, height: s }} className="shrink-0 object-contain" />;
const KenalGaya: React.FC<{ j: E.Jenis; contoh: string }> = ({ j, contoh }) => (
  <Blok title={E.GAYA[j].nama} say={`${E.GAYA[j].nama}. ${E.GAYA[j].arti} ${contoh}`}>
    <Catatan>{E.GAYA[j].arti}</Catatan>
    <Catatan><b className="text-slate-900">Contoh:</b> {contoh}</Catatan>
  </Blok>
);
const Legenda: React.FC<{ j: E.Jenis[] }> = ({ j }) => (
  <Blok title="Warna panah"><div className="flex flex-wrap gap-1.5 pb-2 pt-0.5">{j.map((x) => <Titik key={x} j={x} />)}</div></Blok>
);
/** Bars that compare measured lengths. */
const Batang: React.FC<{ isi: Array<{ k: string; label: string; cm: number; kini?: boolean }>; maks: number; kosong: string }> = ({ isi, maks, kosong }) =>
  isi.length ? (
    <div className="space-y-1.5 pb-2 pt-1">
      {isi.map((x) => (
        <div key={x.k}>
          <div className="flex justify-between text-[14.5px]"><span className={x.kini ? 'font-bold text-slate-900' : 'text-slate-600'}>{x.label}</span><b className="tabular-nums text-slate-900">{x.cm} cm</b></div>
          <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(3, (100 * x.cm) / maks)}%`, background: x.kini ? 'var(--mod)' : '#9db3d3' }} /></div>
        </div>
      ))}
    </div>
  ) : <Catatan>{kosong}</Catatan>;

/* ------------------------------------------------------------ notebook */
const PanelOtot: React.FC = () => {
  const { alat, fase, pindah, arah } = L.otot.use((s) => s);
  const kata = fase !== 'selesai' ? 'Atur kekuatannya, lalu lihat seberapa jauh bendanya berpindah.' : pindah < 1 ? 'Bendanya belum bergerak. Gaya gesek lantai menahan sekuat doronganmu. Tambah kekuatannya.' : `${L.BEBAN[alat].nama} berpindah ${pindah} cm karena ${arah === 'dorong' ? 'dorongan' : 'tarikan'}.`;
  return (
    <>
      <KenalGaya j="otot" contoh="mendorong gerobak, menarik kotak mainan, mengangkat tas." />
      <Blok title="Pengamatan" say={kata}><Catatan>{kata}</Catatan></Blok>
      <Blok title="Coba bandingkan"><Catatan>Kotak lebih berat digerakkan daripada gerobak, karena gerobak punya roda.</Catatan></Blok>
      <Legenda j={['otot', 'gesek']} />
    </>
  );
};
const PanelGesek: React.FC = () => {
  const { hasil, fase } = L.gesek.use((s) => s);
  return (
    <>
      <KenalGaya j="gesek" contoh="sepatu dengan lantai, rem dengan roda." />
      <Blok title="Jarak berhenti">
        <Batang isi={hasil && fase === 'selesai' ? [{ k: 'a', label: 'Lantai licin', cm: hasil[0], kini: true }, { k: 'b', label: 'Lantai kasar', cm: hasil[1], kini: true }] : []} maks={65} kosong="Dorong kedua kotak dengan kekuatan yang sama. Mana yang berhenti lebih dulu?" />
        {hasil && fase === 'selesai' && <Catatan>Lantai kasar menahan lebih kuat, jadi kotaknya cepat berhenti.</Catatan>}
      </Blok>
      <Legenda j={['gesek']} />
    </>
  );
};
const PanelMagnet: React.FC = () => {
  const { lekat, jarak } = L.paku.use((s) => s);
  const kata = lekat ? 'Paku melompat ke magnet sebelum disentuh. Makin dekat, tarikannya makin kuat.' : jarak > 4 ? 'Dekatkan magnetnya sedikit demi sedikit. Kapan paku mulai bergerak?' : 'Sebentar lagi! Tarikannya mulai terasa.';
  return (
    <>
      <KenalGaya j="magnet" contoh="magnet menarik paku dan klip kertas." />
      <Blok title="Pengamatan" say={kata}><Kemajuan label="Paku menempel" n={lekat} dari={6} /><Catatan>{kata}</Catatan></Blok>
      <Legenda j={['magnet']} />
    </>
  );
};
const PanelGravitasi: React.FC = () => {
  const { waktu, udara, fase } = L.jatuhan.use((s) => s);
  const ada = fase === 'selesai';
  const kata = !ada ? 'Ketiganya dilepas dari tinggi yang sama. Mana yang sampai lebih dulu?' : udara ? 'Bumi menarik semuanya ke bawah. Udara menahan bulu yang ringan dan lebar, jadi bulu paling lambat.' : 'Tanpa udara tidak ada yang menahan. Ketiganya sampai bersamaan.';
  return (
    <>
      <KenalGaya j="gravitasi" contoh="buah jatuh dari pohon, air hujan turun." />
      <Blok title="Waktu jatuh" say={kata}>
        {(Object.keys(L.JATUH) as L.JatuhId[]).map((id) => <Baris key={id} label={<><Gb id={`benda:${id}`} s={28} />{L.JATUH[id].nama}</>}>{waktu[id] !== undefined ? `${waktu[id]!.toFixed(1).replace('.', ',')} detik` : '–'}</Baris>)}
        <Catatan>{kata}</Catatan>
      </Blok>
      <Legenda j={['gravitasi']} />
    </>
  );
};
const PanelPegas: React.FC = () => {
  const { alat, catat, tarik, pantul } = L.pegas.use((s) => s);
  return (
    <>
      <KenalGaya j="pegas" contoh="trampolin, ketapel, per di dalam pulpen." />
      {alat === 'trampolin' ? (
        <Blok title="Pengamatan" say="Kain meregang saat ditekan bola, lalu mendorong bola ke atas."><Baris label="Pantulan" kuat>{pantul}</Baris><Catatan>Kain meregang saat ditekan bola, lalu mendorong bola ke atas. Pantulannya makin lama makin rendah.</Catatan></Blok>
      ) : (
        <Blok title="Jarak lemparan"><Batang isi={catat.map((c) => ({ k: String(c.tarik), label: `Tarikan ${c.tarik} cm`, cm: c.cm, kini: c.tarik === tarik }))} maks={100} kosong="Tarik karetnya, lalu lepaskan. Bandingkan tarikan pendek dan panjang." />{catat.length > 1 && <Catatan>Makin jauh karet ditarik, makin kuat dorongannya.</Catatan>}</Blok>
      )}
      <Legenda j={alat === 'trampolin' ? ['pegas', 'gravitasi'] : ['pegas']} />
    </>
  );
};
const PanelPengaruh: React.FC = () => {
  useUi((s) => s.sub.pengaruh);
  const { fase, foto } = L.aksi.use((s) => s);
  const isi = L.laporan.use((s) => s.isi);
  const id = L.cobaKini();
  if (!id) return null;
  const c = E.COBA[id];
  const selesai = fase === 'selesai';
  return (
    <>
      <Blok title={E.JUDUL_PENGARUH[c.pengaruh]} say={`${c.nama}. ${c.awal} ${selesai ? `${c.akhir} ${c.simpul}` : ''}`}>
        <Catatan><b className="text-slate-900">{c.nama}</b></Catatan>
        <div className="flex flex-wrap gap-1.5 pb-1.5">{c.gaya.map((j) => <Titik key={j} j={j} />)}</div>
      </Blok>
      <Blok title="Sebelum dan sesudah">
        <div className="grid grid-cols-2 gap-2 pb-1 pt-1">
          {([['Awal', foto?.awal, c.awal], ['Akhir', foto?.akhir, selesai ? c.akhir : '…']] as const).map(([t, src, kata]) => (
            <div key={t}>
              <div className="aspect-[3/2] overflow-hidden rounded-[8px] border border-slate-200 bg-slate-100">{src && <img src={src} alt={`Keadaan ${t.toLowerCase()}`} className="h-full w-full object-cover" />}</div>
              <p className="pt-1 text-[13.5px] leading-snug text-slate-700"><b className="text-slate-900">{t}:</b> {kata}</p>
            </div>
          ))}
        </div>
        {selesai && <Catatan><b className="text-[var(--mod)]">{c.simpul}</b></Catatan>}
      </Blok>
      <Blok title="Laporanku"><Kemajuan label="Sudah dicatat" n={isi.length} dari={L.MAKS_CATAT} />{isi.length > 0 && <Btn className="mb-1 w-full" onClick={() => { setModule('laporan'); setSub('tulis'); }}><FileText className={ic} />Buka laporan</Btn>}</Blok>
    </>
  );
};
const PanelLintasan: React.FC = () => {
  const { permukaan: p, catat, tinggi, benda } = L.lintasan.use((s) => s);
  const isi = E.PERMUKAAN.flatMap((x) => catat.filter((c) => c.p === x));
  const kata = `Gaya gesek di ${E.LINTASAN[p].nama} ${E.LINTASAN[p].kata}.`;
  return (
    <>
      <Blok title={E.LINTASAN[p].nama} say={kata}><Baris label="Gaya gesek" warna={E.GAYA.gesek.warna}>{E.LINTASAN[p].kata}</Baris></Blok>
      <Blok title="Jarak berhenti">
        <Batang isi={isi.map((c) => ({ k: c.p, label: E.LINTASAN[c.p].nama, cm: c.cm, kini: c.p === p }))} maks={100} kosong="Pilih permukaan, lalu luncurkan. Di mana benda paling cepat berhenti?" />
        {isi.length > 1 && <Catatan>Makin kasar permukaannya, makin besar gaya geseknya dan makin pendek jaraknya.</Catatan>}
      </Blok>
      <Blok title="Percobaan yang adil"><Catatan>Benda ({benda}) dan tinggi jalur ({['', 'rendah', 'sedang', 'tinggi'][tinggi]}) tetap sama. Yang diganti hanya permukaannya.</Catatan></Blok>
    </>
  );
};
const PanelRem: React.FC = () => {
  const { ban, jalan, catat, fase } = L.rem.use((s) => s);
  const kata = fase === 'selesai' ? E.kataRem(ban, jalan) : 'Kecepatannya selalu sama. Ban mana yang berhenti lebih cepat di jalan basah?';
  return (
    <>
      <Blok title="Pengamatan" say={kata}><Catatan>{kata}</Catatan></Blok>
      <Blok title="Jarak berhenti"><Batang isi={catat.map((c) => ({ k: c.ban + c.jalan, label: `Ban ${c.ban === 'alur' ? 'beralur' : 'gundul'}, jalan ${c.jalan}`, cm: c.cm, kini: c.ban === ban && c.jalan === jalan }))} maks={100} kosong="Belum ada hasil. Tekan Jalan & Rem!" /></Blok>
      <Blok title="Di jalan raya" say="Ganti ban yang sudah gundul, dan pelan-pelan saat hujan."><Catatan>Ganti ban yang sudah gundul, dan pelan-pelan saat hujan.</Catatan></Blok>
    </>
  );
};
const PanelUji: React.FC = () => {
  const { hasil, kini } = L.uji.use((s) => s);
  const akhir = hasil[hasil.length - 1];
  const daftar = (t: boolean) => hasil.filter((i) => E.UJI[i].tarik === t).map((i) => E.UJI[i].nama).join(', ') || '–';
  return (
    <>
      <Blok title="Kemajuan"><Kemajuan label="Sudah diuji" n={hasil.length} dari={8} /></Blok>
      <Blok title={kini ? E.UJI[kini].nama : akhir ? 'Hasil terakhir' : 'Petunjuk'} say={kini ? `Menguji ${E.UJI[kini].nama}.` : akhir ? E.kalimatUji(akhir) : 'Ketuk satu benda. Tebak dulu, ditarik magnet atau tidak?'}>
        <Catatan>{kini ? `Terbuat dari ${E.UJI[kini].bahan}. Perhatikan saat magnet mendekat…` : akhir ? E.kalimatUji(akhir) : 'Ketuk satu benda. Tebak dulu: ditarik magnet atau tidak?'}</Catatan>
      </Blok>
      <Blok title="Ditarik magnet"><Catatan>{daftar(true)}</Catatan></Blok>
      <Blok title="Tidak ditarik"><Catatan>{daftar(false)}</Catatan></Blok>
      {hasil.length === 8 && <Blok title="Kesimpulan" say="Magnet menarik benda dari besi dan baja. Tidak semua logam ditarik magnet."><Catatan>Magnet menarik benda dari besi dan baja. Tidak semua logam ditarik magnet.</Catatan></Blok>}
    </>
  );
};
const PanelKutub: React.FC = () => {
  const { a, b, keadaan } = L.kutub.use((s) => s);
  const tarik = E.interaksi(a, b) === 'tarik';
  const kata = `Kutub ${a} bertemu kutub ${b}: ${tarik ? 'kutub berbeda, tarik-menarik.' : 'kutub sama, tolak-menolak.'}`;
  return (
    <>
      <Blok title={tarik ? 'Tarik-menarik' : 'Tolak-menolak'} say={kata.replace(/kutub U/gi, 'kutub utara').replace(/kutub S/gi, 'kutub selatan')}>
        <Catatan>{kata}</Catatan>
        <Catatan>{keadaan === 'menempel' ? 'Keduanya menempel. Balik salah satu kutubnya!' : keadaan === 'terdorong' ? 'Magnet kanan terdorong menjauh tanpa disentuh.' : 'Tekan Dekatkan, atau seret magnet kanan lalu lepaskan.'}</Catatan>
      </Blok>
      <Blok title="Kutub magnet"><Baris label="U = kutub utara" warna="#e0393a">{' '}</Baris><Baris label="S = kutub selatan" warna="#2f6fd0">{' '}</Baris></Blok>
      <Blok title="Garis gaya" say="Garis yang rapat berarti gaya magnetnya kuat. Paling rapat di dekat kutub."><Catatan>Garis yang rapat berarti gaya magnetnya kuat. Paling rapat di dekat kutub.</Catatan></Blok>
    </>
  );
};
const PanelHarian: React.FC = () => {
  const { id, tutup } = L.harian.use((s) => s);
  const h = L.HARIAN[id];
  return (
    <>
      <Blok title={h.nama} say={tutup ? h.kata : h.tanya}><Catatan>{tutup ? h.kata : h.tanya}</Catatan></Blok>
      <Blok title="Cari di rumah" say="Coba cari benda lain di rumahmu yang memakai magnet."><Catatan>Coba cari benda lain di rumahmu yang memakai magnet, misalnya speaker, gantungan pisau, atau mainan huruf.</Catatan></Blok>
      <Legenda j={['magnet']} />
    </>
  );
};
const PanelTulis: React.FC = () => {
  const s = L.laporan.use((x) => x);
  const c = L.kiniLaporan(s);
  const area = (k: 'awal' | 'akhir' | 'simpul', judul: string, contoh: string, baris: number) => (
    <Blok title={judul} say={c![k] || contoh}>
      <textarea value={c![k]} rows={baris} maxLength={170} aria-label={judul} placeholder={contoh} onChange={(e) => L.tulisLaporan(c!.id, { [k]: e.target.value })} className={`${isian} mb-1.5 resize-none py-2 leading-snug`} />
      {k === 'simpul' && !c!.simpul && <Btn className="mb-1 w-full bg-slate-100" onClick={() => L.tulisLaporan(c!.id, { simpul: E.COBA[c!.coba].simpul })}><Lightbulb className={ic} />Bantu aku</Btn>}
    </Blok>
  );
  return (
    <>
      <Blok title="Namaku"><input value={s.penulis} maxLength={40} aria-label="Nama" placeholder="Tulis namamu" onChange={(e) => L.laporan.set({ penulis: e.target.value })} className={`${isian} mb-2 h-12`} /></Blok>
      {c ? (
        <>
          <Blok title="Nama percobaan"><input value={c.nama} maxLength={44} aria-label="Nama percobaan" placeholder={E.COBA[c.coba].nama} onChange={(e) => L.tulisLaporan(c.id, { nama: e.target.value })} className={`${isian} mb-2 h-12`} /></Blok>
          <Blok title="Gaya yang bekerja">
            <div className="flex flex-wrap gap-1.5 pb-2 pt-0.5">
              {E.JENIS.map((j) => {
                const on = c.gaya.includes(j);
                return <button key={j} type="button" aria-pressed={on} onClick={() => L.tulisLaporan(c.id, { gaya: on ? c.gaya.filter((x) => x !== j) : [...c.gaya, j] })} className="flex h-12 items-center gap-1.5 rounded-[10px] border-2 px-3 text-[14px] font-bold" style={on ? { borderColor: E.GAYA[j].warna, color: E.GAYA[j].tinta } : { borderColor: '#e2e0dd', color: '#78756f' }}>{on && <Check className="h-4 w-4" />}{E.GAYA[j].nama.replace('Gaya ', '')}</button>;
              })}
            </div>
          </Blok>
          {area('awal', 'Keadaan awal', 'Tulis keadaan sebelum diberi gaya…', 2)}
          {area('akhir', 'Keadaan akhir', 'Tulis yang terjadi sesudahnya…', 2)}
          {area('simpul', 'Kesimpulan', 'Apa pengaruh gaya pada benda itu?', 3)}
          <Btn className="mb-1 w-full" onClick={() => L.hapusLaporan(c.id)}><Trash2 className={ic} />Hapus percobaan ini</Btn>
        </>
      ) : <Blok title="Cara mengisi" say="Lakukan percobaan di Pengaruh Gaya, lalu tekan Catat ke Laporan."><Catatan>Lakukan percobaan di <b>Pengaruh Gaya</b>, lalu tekan <b>Catat ke Laporan</b>. Foto sebelum dan sesudahnya muncul di sini.</Catatan></Blok>}
    </>
  );
};
const PanelPilah: React.FC = () => {
  const { letak, pilih, kata, solusi } = L.pilah.use((s) => s);
  const rugi = E.SITUASI_ID.filter((i) => letak[i] === 'rugi');
  const s = pilih && E.SITUASI[pilih];
  return (
    <>
      <Blok title="Kemajuan"><Kemajuan label="Sudah terpilah" n={Object.keys(letak).length} dari={12} /></Blok>
      {s ? (
        <Blok title="Kartu terpilih" say={`${s.teks}. ${letak[pilih] ? '' : s.tanya}`}>
          <div className="flex items-center gap-3 pb-1"><Gb id={`situasi:${pilih}`} s={64} /><p className="text-[15px] font-bold leading-snug text-slate-900">{s.teks}</p></div>
          <div className="pb-1.5"><Titik j={s.gaya} /></div>
          {letak[pilih] === 'rugi' ? (solusi.includes(pilih) ? <Catatan><b className="text-[#15743a]">Solusi:</b> {s.solusi}</Catatan> : <Btn primary className="mb-1.5 w-full" onClick={() => L.beriSolusi(pilih)}><Lightbulb className={ic} />Solusi</Btn>) : <Catatan>{letak[pilih] ? 'Gaya ini membantu kita.' : s.tanya}</Catatan>}
        </Blok>
      ) : <Blok title="Petunjuk" say={kata || 'Gaya bisa membantu, bisa juga merugikan. Seret setiap kartu ke kotaknya.'}><Catatan>{kata || 'Gaya bisa membantu, bisa juga merugikan. Seret setiap kartu ke kotaknya.'}</Catatan></Blok>}
      {rugi.length > 0 && <Blok title="Solusi">{rugi.map((i) => <button key={i} type="button" onClick={() => L.beriSolusi(i)} className="flex min-h-12 w-full items-center gap-2.5 rounded-[10px] px-1.5 py-1 text-left text-[14px] leading-snug text-slate-700 hover:bg-slate-100"><Gb id={`situasi:${i}`} s={34} /><span>{solusi.includes(i) ? <b className="text-[#15743a]">{E.SITUASI[i].solusi}</b> : E.SITUASI[i].teks}</span></button>)}</Blok>}
    </>
  );
};
const PANEL: Record<string, React.FC> = { otot: PanelOtot, gesek: PanelGesek, magnet: PanelMagnet, gravitasi: PanelGravitasi, pegas: PanelPegas, gerak: PanelPengaruh, henti: PanelPengaruh, arah: PanelPengaruh, ubah: PanelPengaruh, lintasan: PanelLintasan, rem: PanelRem, uji: PanelUji, kutub: PanelKutub, harian: PanelHarian, tulis: PanelTulis, pilah: PanelPilah };
export const Panel: React.FC = () => {
  const P = PANEL[useUi((s) => s.sub[s.activeModule])] ?? PanelOtot;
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
const Geser: React.FC<{ label: string; nilai: string; min: number; max: number; step?: number; value: number; onChange: (n: number) => void; balik?: boolean }> = ({ label, nilai, min, max, step = 1, value, onChange, balik }) => (
  <label className="flex items-center gap-3 px-3">
    <span className="whitespace-nowrap"><span className="block text-[11.5px] font-semibold leading-tight text-slate-500">{label}</span><span className="block min-w-[58px] text-[15px] font-bold leading-tight tabular-nums text-slate-800">{nilai}</span></span>
    <span className="w-[180px] max-[1100px]:w-[130px]"><input type="range" className="geser" aria-label={label} min={min} max={max} step={step} value={balik ? max + min - value : value} onChange={(e) => onChange(balik ? max + min - +e.target.value : +e.target.value)} /></span>
  </label>
);
const TINGKAT = ['', 'sangat pelan', 'pelan', 'sedang', 'kuat', 'sangat kuat'];
/** Start button that turns into "Ulangi" when the run is over. */
const Jalan: React.FC<{ fase: L.Fase; teks: React.ReactNode; onMulai: () => void; onUlang: () => void }> = ({ fase, teks, onMulai, onUlang }) =>
  fase === 'selesai' ? <Btn primary onClick={onUlang}><Undo2 className={ic} />Ulangi</Btn> : <Btn primary disabled={fase === 'gerak'} onClick={onMulai}>{teks}</Btn>;
const Kekuatan: React.FC<{ value: 1 | 2 | 3; onChange: (k: 1 | 2 | 3) => void; mati?: boolean }> = ({ value, onChange, mati }) => (
  <div className={mati ? 'pointer-events-none opacity-50' : ''}><Segment value={value} options={[{ id: 1, label: 'Pelan' }, { id: 2, label: 'Sedang' }, { id: 3, label: 'Kuat' }]} onChange={(k) => onChange(k as 1 | 2 | 3)} /></div>
);

const DockOtot: React.FC = () => {
  const { alat, arah, kuat, fase } = L.otot.use((s) => s);
  const set = (p: Partial<ReturnType<typeof L.otot.get>>) => L.otot.set({ ...p, fase: 'siap' });
  return (
    <div className={`flex items-center gap-1 ${fase === 'gerak' ? 'pointer-events-none' : ''}`}>
      <Deret value={alat} options={[{ id: 'gerobak', label: 'Gerobak', gb: 'benda:gerobak' }, { id: 'kotak', label: 'Kotak mainan', gb: 'benda:kotak' }]} onChange={(a) => set({ alat: a })} />
      <Batas />
      <Segment value={arah} options={[{ id: 'dorong', label: 'Dorong' }, { id: 'tarik', label: 'Tarik' }]} onChange={(a) => set({ arah: a })} />
      <Geser label="Kekuatan otot" nilai={TINGKAT[kuat]} min={1} max={5} value={kuat} onChange={(k) => set({ kuat: k })} />
      <Jalan fase={fase} teks={<><Play className={ic} />{arah === 'dorong' ? 'Dorong!' : 'Tarik!'}</>} onMulai={() => L.mulai(L.otot)} onUlang={() => L.ulang(L.otot)} />
    </div>
  );
};
const DockGesek: React.FC = () => {
  const { kuat, fase } = L.gesek.use((s) => s);
  return (
    <>
      <div className={fase === 'gerak' ? 'pointer-events-none opacity-50' : ''}><Segment value={kuat} options={[{ id: 1, label: 'Dorong pelan' }, { id: 2, label: 'Dorong kuat' }]} onChange={(k) => L.gesek.set({ kuat: k as 1 | 2, fase: 'siap' })} /></div>
      <Batas />
      <Jalan fase={fase} teks={<><Play className={ic} />Dorong Keduanya!</>} onMulai={() => L.mulai(L.gesek)} onUlang={() => L.ulang(L.gesek)} />
    </>
  );
};
const DockMagnet: React.FC = () => {
  const { jarak, lekat } = L.paku.use((s) => s);
  return (
    <>
      <Geser label="Jarak magnet" nilai={jarak ? `${jarak} cm` : 'dekat'} min={0} max={10} step={0.5} balik value={jarak} onChange={(j) => L.paku.set({ jarak: j })} />
      <Batas />
      <Btn disabled={!lekat && jarak === 10} onClick={() => L.paku.set((s) => ({ jarak: 10, lekat: 0, ulang: s.ulang + 1 }))}><Undo2 className={ic} />Lepas Paku</Btn>
    </>
  );
};
const DockGravitasi: React.FC = () => {
  const { udara, fase } = L.jatuhan.use((s) => s);
  return (
    <>
      <div className={fase === 'gerak' ? 'pointer-events-none opacity-50' : ''}><Segment value={udara ? 'ada' : 'hampa'} options={[{ id: 'ada', label: <><Wind className={ic} />Ada udara</> }, { id: 'hampa', label: 'Tanpa udara' }]} onChange={(u) => L.jatuhan.set({ udara: u === 'ada', fase: 'siap', waktu: {} })} /></div>
      <Batas />
      <Jalan fase={fase} teks={<><Play className={ic} />Jatuhkan!</>} onMulai={() => { L.jatuhan.set({ waktu: {} }); L.mulai(L.jatuhan); }} onUlang={() => L.ulang(L.jatuhan)} />
    </>
  );
};
const DockPegas: React.FC = () => {
  const { alat, tinggi, tarik, fase } = L.pegas.use((s) => s);
  const set = (p: Partial<ReturnType<typeof L.pegas.get>>) => L.pegas.set({ ...p, fase: 'siap', pantul: 0 });
  return (
    <div className={`flex items-center gap-1 ${fase === 'gerak' ? 'pointer-events-none' : ''}`}>
      <Deret value={alat} options={[{ id: 'trampolin', label: 'Trampolin', gb: 'benda:trampolin' }, { id: 'ketapel', label: 'Ketapel', gb: 'benda:ketapel' }]} onChange={(a) => set({ alat: a })} />
      <Batas />
      {alat === 'trampolin' ? <Geser label="Tinggi bola" nilai={['', 'rendah', 'sedang', 'tinggi'][tinggi]} min={1} max={3} value={tinggi} onChange={(t) => set({ tinggi: t })} /> : <Geser label="Tarikan karet" nilai={`${tarik} cm`} min={1} max={5} value={tarik} onChange={(t) => set({ tarik: t })} />}
      <Jalan fase={fase} teks={<><Play className={ic} />{alat === 'trampolin' ? 'Jatuhkan!' : 'Lepas!'}</>} onMulai={() => { L.pegas.set({ pantul: 0 }); L.mulai(L.pegas); }} onUlang={() => set({})} />
    </div>
  );
};
const Catat: React.FC = () => {
  const foto = L.aksi.use((s) => s.foto);
  return <Btn glow={!!foto} disabled={!foto} onClick={L.catat} title="Catat ke Laporan"><ClipboardPen className={ic} /><span className="max-[1100px]:hidden">Catat ke Laporan</span><span className="hidden max-[1100px]:inline">Catat</span></Btn>;
};
const DockGerak: React.FC = () => {
  const { kuat, fase } = L.aksi.use((s) => s);
  return (
    <>
      <Kekuatan value={kuat} mati={fase === 'gerak'} onChange={(k) => { L.bersih(); L.aksi.set({ kuat: k }); }} />
      <Batas />
      <Jalan fase={fase} teks={<><Footprints className={ic} />Tendang!</>} onMulai={() => L.mulai(L.aksi)} onUlang={L.bersih} />
      <Catat />
    </>
  );
};
const DockHenti: React.FC = () => {
  const { henti, kuat, fase, rem } = L.aksi.use((s) => s);
  return (
    <>
      <Segment value={henti} options={[{ id: 'rem', label: 'Rem sepeda' }, { id: 'bantal', label: 'Bantalan' }]} onChange={(h) => { L.bersih(); L.aksi.set({ henti: h }); }} />
      <Batas />
      {henti === 'bantal' && <Kekuatan value={kuat} mati={fase === 'gerak'} onChange={(k) => { L.bersih(); L.aksi.set({ kuat: k }); }} />}
      {henti === 'rem' && fase === 'gerak' ? <Btn primary glow={!rem} disabled={rem} onClick={() => L.aksi.set({ rem: true })}>Tarik Rem!</Btn> : <Jalan fase={fase} teks={<><Play className={ic} />{henti === 'rem' ? 'Putar Roda' : 'Luncurkan!'}</>} onMulai={() => L.mulai(L.aksi)} onUlang={L.bersih} />}
      <Catat />
    </>
  );
};
const DockArah: React.FC = () => {
  const { kuat, fase } = L.aksi.use((s) => s);
  return (
    <>
      <Kekuatan value={kuat} mati={fase === 'gerak'} onChange={(k) => { L.bersih(); L.aksi.set({ kuat: k }); }} />
      <Batas />
      <Jalan fase={fase} teks={<><Play className={ic} />Gelindingkan!</>} onMulai={() => L.mulai(L.aksi)} onUlang={L.bersih} />
      <Catat />
    </>
  );
};
const DockUbah: React.FC = () => {
  const { ubah, tekan, dalam } = L.aksi.use((s) => s);
  return (
    <>
      <Segment value={ubah} options={[{ id: 'plastisin', label: 'Plastisin' }, { id: 'botol', label: 'Botol' }, { id: 'kaleng', label: 'Kaleng' }]} onChange={(u) => { L.bersih(); L.aksi.set({ ubah: u }); }} />
      <Geser label="Tekanan" nilai={tekan ? `${tekan}%` : 'lepas'} min={0} max={100} step={5} value={tekan} onChange={setTekan} />
      {dalam > 0 && tekan === 0 ? <Btn primary onClick={L.bersih}><Undo2 className={ic} />Benda Baru</Btn> : <Btn primary onClick={() => setTekan(tekan ? 0 : 100)}>{tekan ? 'Angkat' : 'Tekan!'}</Btn>}
      <Catat />
    </>
  );
};
const DockLintasan: React.FC = () => {
  const { permukaan, benda, tinggi, fase } = L.lintasan.use((s) => s);
  const cat: Record<E.Permukaan, string> = { es: '#bfe3f5', keramik: '#e9e1d1', aspal: '#7a8087', karpet: '#b8503f' };
  return (
    <div className={`flex items-center gap-1 ${fase === 'gerak' ? 'pointer-events-none' : ''}`}>
      <Segment value={permukaan} options={E.PERMUKAAN.map((p) => ({ id: p, title: E.LINTASAN[p].nama, label: <><span className="h-5 w-5 shrink-0 rounded-[5px] border border-black/10" style={{ background: cat[p] }} /><span className="max-[1180px]:text-[14px]">{E.LINTASAN[p].nama.split(' ').filter((x) => x !== 'Jalan')[0]}</span></> }))} onChange={(p) => L.lintasan.set({ permukaan: p, fase: 'siap' })} />
      <Btn title={`Benda: ${benda === 'mobil' ? 'mobil' : 'kotak kayu'}. Ketuk untuk mengganti`} onClick={() => L.setLintasan({ benda: benda === 'mobil' ? 'kotak' : 'mobil' })}><RefreshCw className="h-4 w-4 text-slate-400" />{benda === 'mobil' ? 'Mobil' : 'Kotak'}</Btn>
      <Btn title="Ganti tinggi jalur" onClick={() => L.setLintasan({ tinggi: (tinggi % 3) + 1 })}><RefreshCw className="h-4 w-4 text-slate-400" />{['', 'Rendah', 'Sedang', 'Tinggi'][tinggi]}</Btn>
      <Jalan fase={fase} teks={<><Play className={ic} />Luncurkan!</>} onMulai={() => L.mulai(L.lintasan)} onUlang={() => L.ulang(L.lintasan)} />
    </div>
  );
};
const DockRem: React.FC = () => {
  const { ban, jalan, fase } = L.rem.use((s) => s);
  return (
    <div className={`flex items-center gap-1 ${fase === 'gerak' ? 'pointer-events-none' : ''}`}>
      <Segment value={ban} options={[{ id: 'alur', label: <><Waves className={ic} />Ban beralur</> }, { id: 'gundul', label: 'Ban gundul' }]} onChange={(b) => L.rem.set({ ban: b, fase: 'siap' })} />
      <Segment value={jalan} options={[{ id: 'kering', label: <><Sun className={ic} />Kering</> }, { id: 'basah', label: <><CloudRain className={ic} />Basah</> }]} onChange={(j) => L.rem.set({ jalan: j, fase: 'siap' })} />
      <Batas />
      <Jalan fase={fase} teks={<><Play className={ic} />Jalan & Rem!</>} onMulai={() => L.mulai(L.rem)} onUlang={() => L.ulang(L.rem)} />
    </div>
  );
};
const DockUji: React.FC = () => {
  const { kini, hasil } = L.uji.use((s) => s);
  return <Deret value={kini} options={E.UJI_ID.map((id) => ({ id, label: E.UJI[id].nama, gb: `benda:${id}` }))} onChange={L.ujikan} beres={(id) => hasil.includes(id)} />;
};
const DockKutub: React.FC = () => {
  const { garis } = L.kutub.use((s) => s);
  return (
    <>
      <Btn onClick={() => L.balik('a')} title="Balik kutub magnet kiri"><ArrowLeft className={ic} />Balik Kiri</Btn>
      <Btn onClick={() => L.balik('b')} title="Balik kutub magnet kanan">Balik Kanan<ArrowRight className={ic} /></Btn>
      <Batas />
      <Btn className={garis ? 'text-[var(--mod)]' : ''} onClick={() => L.kutub.set({ garis: !garis })}><Waves className={ic} />Garis gaya {garis ? 'ON' : 'OFF'}</Btn>
      <Btn primary onClick={L.dekatkan}><Magnet className={ic} />Dekatkan</Btn>
    </>
  );
};
const DockHarian: React.FC = () => {
  const { id, tutup } = L.harian.use((s) => s);
  return (
    <>
      <Segment value={id} options={(Object.keys(L.HARIAN) as L.HarianId[]).map((h) => ({ id: h, label: L.HARIAN[h].nama }))} onChange={(h) => L.harian.set({ id: h, tutup: false })} />
      <Batas />
      <Btn primary onClick={L.gantiHarian}>{id === 'kompas' ? (tutup ? 'Jauhkan Magnet' : 'Dekatkan Magnet') : tutup ? 'Buka' : 'Tutup'}</Btn>
    </>
  );
};
const DockTulis: React.FC = () => {
  const s = L.laporan.use((x) => x);
  const c = L.kiniLaporan(s);
  if (!c) return <Btn primary onClick={() => setModule('pengaruh')}><Play className={ic} />Mulai Percobaan</Btn>;
  return (
    <>
      <div className="flex gap-1">
        {s.isi.map((q, i) => <button key={q.id} type="button" title={q.nama} aria-label={`Percobaan ${i + 1}: ${q.nama}`} aria-pressed={q.id === c.id} onClick={() => L.laporan.set({ pilih: q.id })} className={`h-14 w-[74px] overflow-hidden rounded-[9px] border-[3px] max-[1100px]:w-14 ${q.id === c.id ? 'border-[var(--mod)]' : 'border-transparent opacity-75 hover:opacity-100'}`}><img src={q.foto.akhir} alt="" draggable={false} className="h-full w-full object-cover" /></button>)}
      </div>
      <Batas />
      <Btn primary onClick={() => setUi({ presentasi: true })}><Presentation className={ic} />Presentasi</Btn>
      <Btn onClick={() => void simpanLaporan('png')}>Simpan PNG</Btn>
      <Btn onClick={() => void simpanLaporan('pdf')}>Simpan PDF</Btn>
    </>
  );
};
const DockPilah: React.FC = () => {
  const { pilih, letak } = L.pilah.use((s) => s);
  const bisa = pilih && !letak[pilih];
  return (
    <>
      <Btn disabled={!bisa} onClick={() => pilih && L.taruhKartu(pilih, 'manfaat')}><span className="h-4 w-4 rounded-full bg-[#23a455]" />Manfaat</Btn>
      <Btn disabled={!bisa} onClick={() => pilih && L.taruhKartu(pilih, 'rugi')}><span className="h-4 w-4 rounded-full bg-[#ee8a1c]" />Kerugian</Btn>
      <Batas />
      <Btn onClick={L.pilah.reset}><Undo2 className={ic} />Pilah Ulang</Btn>
      <Btn primary onClick={() => setUi({ presentasi: true })}><Presentation className={ic} />Presentasi</Btn>
    </>
  );
};
const DOCK: Record<string, React.FC> = { otot: DockOtot, gesek: DockGesek, magnet: DockMagnet, gravitasi: DockGravitasi, pegas: DockPegas, gerak: DockGerak, henti: DockHenti, arah: DockArah, ubah: DockUbah, lintasan: DockLintasan, rem: DockRem, uji: DockUji, kutub: DockKutub, harian: DockHarian, tulis: DockTulis, pilah: DockPilah };
export const Dock: React.FC = () => {
  const D = DOCK[useUi((s) => s.sub[s.activeModule])] ?? DockOtot;
  return <D />;
};
