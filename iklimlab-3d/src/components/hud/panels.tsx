import React from 'react';
import { Check, ClipboardPen, CloudRain, FileText, Flame, Leaf, Minus, Moon, Pause, Play, Plus, RefreshCw, ScanEye, Sun, ThermometerSnowflake, ThermometerSun } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';
import { getUi, setModule, setSub, useUi, MODULES } from '../../store/uiStore';
import * as I from '../../math/iklim';
import * as L from '../../store/labStore';
import { GAMBAR, simpanLaporan } from '../scenes/laporan';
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
const Legenda: React.FC<{ isi: Array<[string, string]> }> = ({ isi }) => (
  <div className="space-y-1.5 pb-2 pt-1">{isi.map(([c, t]) => <div key={t} className="flex items-center gap-2.5 text-[15px] text-slate-700"><span className="h-4 w-4 shrink-0 rounded-full" style={{ background: c }} />{t}</div>)}</div>
);
const Butir: React.FC<{ judul: string; children: React.ReactNode }> = ({ judul, children }) => <p className="py-1 text-[15px] leading-snug text-slate-700"><b className="text-slate-900">{judul}:</b> {children}</p>;

/* ------------------------------------------------------------ notebook */
const PanelZona: React.FC = () => {
  const { id, musim } = L.zona.use((s) => s);
  const z = I.ZONA[id];
  const m = z.musim[musim[id]];
  return (
    <>
      <Blok title={z.nama} say={`${z.nama}. Suhu rata-rata ${z.suhu}. Curah hujan ${z.hujan}. Contoh makhluk hidup: ${z.hidup}.`}>
        <Butir judul="Suhu rata-rata">{z.suhu}</Butir>
        <Butir judul="Curah hujan">{z.hujan}</Butir>
        <Butir judul="Makhluk hidup">{z.hidup}</Butir>
        <Butir judul="Contoh tempat">{z.contoh}</Butir>
      </Blok>
      <Blok title={m.nama} say={m.kata}><Catatan>{m.kata}</Catatan></Blok>
      <Blok title="Cuaca atau iklim?" say="Cuaca bisa berubah dalam sehari. Iklim adalah kebiasaan cuaca di suatu daerah selama puluhan tahun.">
        <Catatan>Cuaca bisa berubah dalam sehari. Iklim adalah kebiasaan cuaca di suatu daerah selama puluhan tahun.</Catatan>
      </Blok>
      <Blok title="Coba"><Catatan>Putar bola dunia, lalu ketuk warna zonanya. Zona di utara dan selatan khatulistiwa berpasangan.</Catatan></Blok>
    </>
  );
};
const PanelDampak: React.FC = () => {
  const { t, cuaca } = L.dampak.use((s) => s);
  const k = I.kataDampak(t, cuaca);
  return (
    <>
      <Blok title={`Bumi +${L.derajatPendek(t)}`} say={`Suhu bumi naik ${L.derajatPendek(t)}. ${k.kutub} ${k.desa} ${k.laut}`}>
        <Butir judul="Kutub">{k.kutub}</Butir>
        <Butir judul="Sawah">{k.desa}</Butir>
        <Butir judul="Laut">{k.laut}</Butir>
      </Blok>
      <Blok title="Mengapa dua cuaca?"><Catatan>Saat bumi menghangat, kemarau bisa lebih panjang di satu tempat dan hujan lebih deras di tempat lain.</Catatan></Blok>
      <Blok title="Perlu diingat"><Catatan>Perubahan aslinya berlangsung puluhan tahun. Di sini gambarnya dibuat lebih cepat dan lebih besar.</Catatan></Blok>
    </>
  );
};
const Grafik: React.FC<{ s: ReturnType<typeof L.toples.get> }> = ({ s }) => {
  const [W, H, x0, y0] = [252, 132, 30, 112];
  const X = (m: number) => x0 + (m / I.LAMA) * (W - x0 - 34);
  const Y = (t: number) => y0 - ((t - 24) / 16) * (y0 - 10);
  const garis = (akhir: number) => Array.from({ length: Math.floor(s.menit * 2) + 1 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 2).toFixed(1)} ${Y(I.suhuPada(i / 2, akhir)).toFixed(1)}`).join('');
  const isi = [{ n: 'A', c: '#2a78d6', a: I.suhuAkhir(I.TOPLES_A) }, { n: 'B', c: '#d1432b', a: I.suhuAkhir(I.MODE_B[s.mode].t) }];
  const sama = isi[0].a === isi[1].a;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Toples A ${I.derajat(L.suhuA(s.menit))}, toples B ${I.derajat(L.suhuB(s))}`}>
      {[25, 30, 35, 40].map((t) => <g key={t}><line x1={x0} x2={W - 30} y1={Y(t)} y2={Y(t)} stroke="#e4e2dd" /><text x={x0 - 6} y={Y(t) + 4} textAnchor="end" fontSize="11.5" fill="#6b6862">{t}</text></g>)}
      {[0, 10, 20].map((m) => <text key={m} x={X(m)} y={H - 3} textAnchor="middle" fontSize="11.5" fill="#6b6862">{m}{m === 20 ? ' menit' : ''}</text>)}
      {isi.map((q, i) => <g key={q.n}><path d={garis(q.a)} fill="none" stroke={q.c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={sama && i ? '5 6' : undefined} /><circle cx={X(s.menit)} cy={Y(I.suhuPada(s.menit, q.a))} r="4.5" fill={q.c} stroke="#fff" strokeWidth="2" />{!(sama && i) && <text x={X(s.menit) + 9} y={Y(I.suhuPada(s.menit, q.a)) + (s.menit < 1 ? (i ? -6 : 14) : 4)} fontSize="13" fontWeight="700" fill="#31302d">{sama ? 'A, B' : q.n}</text>}</g>)}
    </svg>
  );
};
const PanelToples: React.FC = () => {
  const s = L.toples.use((x) => x);
  const [a, b] = [L.suhuA(s.menit), L.suhuB(s)];
  const kata = !s.menit ? 'Kedua toples mulai dari 25 °C. Nyalakan lampu, lalu bandingkan termometernya.' : s.mode === 'terbuka' ? 'Kedua toples terbuka. Panas keluar dari keduanya, jadi suhunya sama.' : `Panas keluar dari toples A. Di toples B panas ${s.mode === 'gas' ? 'ditahan tutup dan gas CO₂' : 'ditahan tutup plastik'}, jadi lebih hangat ${I.derajat(b - a)}.`;
  return (
    <>
      <Blok title="Suhu di toples (°C)" say={kata}>
        <Grafik s={s} />
        <Baris label="Toples A" warna="#2a78d6">{I.derajat(a)}</Baris>
        <Baris label="Toples B" warna="#d1432b">{I.derajat(b)}</Baris>
        <Catatan>{kata}</Catatan>
      </Blok>
      <Blok title="Arti butirnya"><Legenda isi={[['#ffc21a', 'Sinar masuk'], ['#f0482b', 'Panas yang ingin keluar'], ...(s.mode === 'gas' ? [[I.ZAT.co2.warna, 'Gas CO₂'] as [string, string]] : [])]} /></Blok>
      <Blok title="Seperti bumi" say="Gas rumah kaca menyelimuti bumi dan menahan sebagian panas. Kalau gasnya terlalu banyak, bumi makin hangat."><Catatan>Gas rumah kaca menyelimuti bumi dan menahan sebagian panas. Kalau gasnya terlalu banyak, bumi makin hangat.</Catatan><Catatan>Toples hanya model, dan angka suhunya contoh.</Catatan></Blok>
    </>
  );
};
const PanelFaktor: React.FC = () => {
  const { kini, jalan, letak, kata } = L.faktor.use((s) => s);
  const baca = jalan ? 'Perhatikan termometernya…' : kata || 'Pilih satu kartu. Toplesnya akan memperlihatkan apa yang terjadi.';
  return (
    <>
      <Blok title={kini ? I.UJI[kini].nama : 'Percobaan mini'} say={baca}><Catatan>{baca}</Catatan></Blok>
      <Blok title="Papan faktor">
        <Kemajuan label="Sudah dikelompokkan" n={Object.keys(letak).length} dari={6} />
        {(['naik', 'tahan'] as const).map((l) => (
          <div key={l} className="pb-2">
            <p className="text-[14.5px] font-bold" style={{ color: I.LACI[l].tinta }}>{I.LACI[l].nama}</p>
            {I.UJI_ID.filter((i) => letak[i] === l).map((i) => <p key={i} className="flex gap-2 pt-1 text-[14.5px] leading-snug text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: I.LACI[l].tinta }} />{I.UJI[i].nama}</p>)}
          </div>
        ))}
      </Blok>
      <Blok title="Di bumi kita"><Catatan>Asap pembakaran menambah gas CO₂, seperti toples yang ditutup. Pohon membantu mengurangi CO₂.</Catatan></Blok>
    </>
  );
};
const GAS: Array<[string, string]> = [[I.ZAT.co2.warna, I.ZAT.co2.nama], [I.ZAT.o2.warna, I.ZAT.o2.nama]];
const PanelLensa: React.FC = () => {
  const { fokus, malam, temu, semua } = L.taman.use((s) => s);
  // at night nothing takes CO₂ in: everything only breathes
  const sifat = fokus && (malam && I.OBJEK[fokus].sifat === 'serap' ? { nama: 'Bernapas', warna: I.SIFAT.alami.warna } : I.SIFAT[I.OBJEK[fokus].sifat]);
  const kata = fokus ? L.kataObjek(fokus, malam) : semua ? 'Semua gas terlihat. Bandingkan mana yang paling banyak melepaskan CO₂.' : 'Geser lensa ke orang, hewan, tumbuhan, atau kendaraan.';
  return (
    <>
      <Blok title={fokus ? I.OBJEK[fokus].nama : 'Lensa detektor'} say={kata}>
        {fokus && <span className="inline-block rounded-full px-3 py-0.5 text-[14px] font-bold text-white" style={{ background: sifat!.warna }}>{sifat!.nama}</span>}
        <Catatan>{kata}</Catatan>
      </Blok>
      <Blok title="Yang sudah diperiksa"><Kemajuan label="Ditemukan" n={temu.length} dari={6} /></Blok>
      <Blok title="Warna gas"><Legenda isi={GAS} /><Catatan>CO₂ dan O₂ sebenarnya tidak berwarna. Warna ini hanya bantuan supaya terlihat.</Catatan></Blok>
    </>
  );
};
const PanelImbang: React.FC = () => {
  const u = L.udara.use((s) => s);
  const [a, sisa] = [I.lepas(u), I.lebih(u)];
  const b = Math.min(a, I.serap(u));
  const kata = sisa ? `Pohon baru menyerap ${b} dari ${a}. Sisanya ${sisa} tetap di udara. Tambah pohon atau kurangi pembakaran.` : `Pohon menyerap semua CO₂ yang dilepaskan. Udara seimbang.`;
  return (
    <>
      <Blok title={I.keadaan(u)} say={kata}>
        {([['CO₂ dilepaskan', a, I.ZAT.co2.warna], ['CO₂ diserap pohon', b, '#3f9b4f']] as const).map(([t, n, c]) => (
          <div key={t} className="pb-2">
            <div className="flex justify-between text-[15px]"><span className="text-slate-700">{t}</span><b className="tabular-nums text-slate-900">{n}</b></div>
            <div className="h-3 rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${(100 * n) / 18}%`, background: c }} /></div>
          </div>
        ))}
        <Catatan>{kata}</Catatan>
      </Blok>
      <Blok title="Dari mana CO₂-nya?"><Baris label="Napas makhluk hidup">4</Baris><Baris label={`${u.mobil} mobil`}>{3 * u.mobil}</Baris><Baris label="Bakar sampah">{u.api ? 5 : 0}</Baris></Blok>
      <Blok title="Perlu diingat"><Catatan>Angkanya contoh. Aslinya perlu jauh lebih banyak pohon untuk menyerap CO₂ satu mobil.</Catatan></Blok>
    </>
  );
};
const PanelKota: React.FC = () => {
  const { pilih, isi } = L.kota.use((s) => s);
  const s = I.SUMBER[pilih];
  const p = isi[pilih];
  const n = I.indeks(isi);
  const kata = p === 'cemar' ? s.kataCemar : p === 'bersih' ? s.kataBersih : 'Belum ada apa-apa di sini. Pilih Karbon atau Bersih di bawah.';
  return (
    <>
      <Blok title={p === 'cemar' ? s.cemar : p === 'bersih' ? s.bersih : s.nama} say={kata}><Catatan>{kata}</Catatan></Blok>
      <Blok title="Indeks CO₂ kota">
        <Baris label={I.kataIndeks(n)} kuat>{n}</Baris>
        <div className="mb-2 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${n}%`, background: I.ZAT.co2.warna }} /></div>
        {I.SUMBER_ID.filter((i) => isi[i] !== 'kosong').map((i) => { const k = isi[i] === 'cemar' ? I.SUMBER[i].naik : I.SUMBER[i].sisa; return <Baris key={i} label={I.SUMBER[i].nama}>{k > 0 ? `+${k}` : `−${-k}`}</Baris>; })}
      </Blok>
      <Blok title="Perlu diingat"><Catatan>Asap kelabu yang terlihat adalah jelaga. CO₂ tidak terlihat, jadi di sini diberi warna ungu. Angkanya contoh.</Catatan></Blok>
    </>
  );
};
const PanelLaporan: React.FC = () => {
  const { penulis, simpul, isi } = L.laporan.use((s) => s);
  return (
    <>
      <Blok title="Laporanku">
        <label className="block pb-2 text-[14px] font-semibold text-slate-600">Nama<input className={`${isian} mt-1 h-12`} maxLength={40} value={penulis} onChange={(e) => L.laporan.set({ penulis: e.target.value })} /></label>
        <label className="block pb-2 text-[14px] font-semibold text-slate-600">Kesimpulanku<textarea className={`${isian} mt-1 min-h-28 resize-none py-2 leading-snug`} maxLength={260} placeholder="Suhu bumi naik karena…" value={simpul} onChange={(e) => L.laporan.set({ simpul: e.target.value })} /></label>
      </Blok>
      <Blok title="Catatan percobaan">
        {MODULES.map((m) => (
          <button key={m.id} type="button" onClick={() => { if (m.id === 'kota') setSub('diorama'); else setModule(m.id); }} className="flex h-12 w-full items-center justify-between rounded-[10px] px-2 text-left text-[15px] font-semibold text-slate-700 hover:bg-slate-100">
            {m.label}{isi[m.id] ? <Check className="h-5 w-5 text-[var(--mod)]" /> : <span className="text-[13.5px] text-slate-500">Buka</span>}
          </button>
        ))}
      </Blok>
    </>
  );
};
const PANEL: Record<string, React.FC> = { zona: PanelZona, dampak: PanelDampak, toples: PanelToples, faktor: PanelFaktor, lensa: PanelLensa, imbang: PanelImbang, diorama: PanelKota, laporan: PanelLaporan };
export const Panel: React.FC = () => {
  const P = PANEL[useUi((s) => s.sub[s.activeModule])] ?? PanelZona;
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
const Geser: React.FC<{ label: string; nilai: string; max: number; step: number; value: number; onChange: (n: number) => void; lebar?: string }> = ({ label, nilai, max, step, value, onChange, lebar = 'w-[180px]' }) => (
  <label className="flex items-center gap-3 px-3">
    <span className="whitespace-nowrap"><span className="block text-[11.5px] font-semibold leading-tight text-slate-500">{label}</span><span className="block min-w-[62px] text-[15px] font-bold leading-tight tabular-nums text-slate-800">{nilai}</span></span>
    <span className={`${lebar} max-[1100px]:w-[130px]`}><input type="range" className="geser" aria-label={label} min={0} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></span>
  </label>
);
/** Which part of the table goes into the report. */
const BIDIK: Record<string, [[number, number, number], number]> = { zona: [[3.9, 2.9, 0], 9.6], dampak: [[0, 2.3, 0], 21], toples: [[0, 3.3, 0], 13], faktor: [[0, 2.7, 0], 12], lensa: [[0, 1.9, 0], 17], imbang: [[0, 2, 0], 21], diorama: [[0, 2, 0], 21] };
const Catat: React.FC = () => (
  <Btn title="Catat ke Laporanku" onClick={() => { const u = getUi(); const b = BIDIK[u.sub[u.activeModule]]; void jepret(...b).then(L.simpanCatatan); }}><ClipboardPen className={ic} /><span className="max-[1100px]:hidden">Catat</span></Btn>
);

const DockZona: React.FC = () => {
  const { id, musim } = L.zona.use((s) => s);
  return (
    <>
      <Deret value={id} options={I.ZONA_ID.map((z) => ({ id: z, label: I.ZONA[z].nama, gb: `alam:${z}` }))} onChange={L.pilihZona} />
      <Batas />
      <Segment value={musim[id]} options={I.ZONA[id].musim.map((m, i) => ({ id: i, label: I.ZONA[id].musim.length > 2 ? m.nama.replace('Musim ', '').replace(/^./, (c) => c.toUpperCase()) : m.nama, title: m.nama }))} onChange={L.pilihMusim} />
      <Batas />
      <Catat />
    </>
  );
};
const DockDampak: React.FC = () => {
  const { t, cuaca } = L.dampak.use((s) => s);
  return (
    <>
      <Geser label="Kenaikan suhu bumi" nilai={`+${I.derajat(t)}`} max={I.MAKS_NAIK} step={0.1} value={t} onChange={(x) => L.dampak.set({ t: x })} lebar="w-[230px]" />
      <Batas />
      <Segment value={cuaca} options={[{ id: 'kemarau', label: <><Sun className={ic} />Kemarau panjang</> }, { id: 'hujan', label: <><CloudRain className={ic} />Hujan ekstrem</> }]} onChange={(c) => L.dampak.set({ cuaca: c })} />
      <Batas />
      <Catat />
    </>
  );
};
const DockToples: React.FC = () => {
  const { mode, menit, jalan } = L.toples.use((s) => s);
  return (
    <>
      <Segment value={mode} options={(Object.keys(I.MODE_B) as I.ModeB[]).map((m) => ({ id: m, label: { terbuka: 'Terbuka', plastik: 'Plastik', gas: 'Plastik + CO₂' }[m], title: `Toples B: ${I.MODE_B[m].nama}` }))} onChange={L.setMode} />
      <Batas />
      <Btn primary onClick={L.jalankanToples}>{jalan ? <><Pause className={ic} />Jeda</> : menit >= I.LAMA ? <><RefreshCw className={ic} />Ulangi</> : <><Play className={ic} />{menit ? 'Lanjut' : 'Nyalakan Lampu'}</>}</Btn>
      <Geser label="Waktu" nilai={`${Math.floor(menit)} menit`} max={I.LAMA} step={0.5} value={menit} onChange={(m) => L.toples.set({ menit: m, jalan: false })} lebar="w-[120px]" />
      <Catat />
    </>
  );
};
const DockFaktor: React.FC = () => {
  const { kini, jalan, letak, teruji } = L.faktor.use((s) => s);
  const siap = !!kini && !jalan && !letak[kini] && teruji.includes(kini);
  return (
    <>
      <Deret value={kini} options={I.UJI_ID.map((u) => ({ id: u, label: I.UJI[u].nama, gb: `alam:${u}` }))} beres={(u) => !!letak[u]} onChange={L.pilihUji} />
      <Batas />
      <Btn disabled={!siap} onClick={() => L.taruhUji(kini!, 'naik')}><ThermometerSun className={ic} style={{ color: I.LACI.naik.warna }} />Suhu naik</Btn>
      <Btn disabled={!siap} onClick={() => L.taruhUji(kini!, 'tahan')}><ThermometerSnowflake className={ic} style={{ color: I.LACI.tahan.warna }} />Suhu turun</Btn>
      <Catat />
    </>
  );
};
const DockLensa: React.FC = () => {
  const { fokus, malam, temu, semua } = L.taman.use((s) => s);
  return (
    <>
      <Deret value={fokus} options={I.OBJEK_ID.map((o) => ({ id: o, label: I.OBJEK[o].nama, gb: `alam:${o}` }))} beres={(o) => temu.includes(o)} onChange={L.bidik} />
      <Batas />
      <Segment value={malam ? 'malam' : 'siang'} options={[{ id: 'siang', label: <><Sun className={ic} />Siang</> }, { id: 'malam', label: <><Moon className={ic} />Malam</> }]} onChange={(v) => { if ((v === 'malam') !== malam) L.gantiMalam(); }} />
      <Btn title={semua ? 'Pakai lensa' : 'Lihat semua gas'} className={semua ? 'bg-[var(--mod-tint)] !text-[var(--mod)]' : ''} onClick={() => L.taman.set({ semua: !semua, fokus: null })}><ScanEye className={ic} /><span className="max-[1240px]:hidden">Semua gas</span></Btn>
      <Catat />
    </>
  );
};
const Hitung: React.FC<{ label: string; gb: string; n: number; maks: number; set: (n: number) => void }> = ({ label, gb, n, maks, set }) => (
  <div className="flex items-center" role="group" aria-label={label}>
    <Btn title={`Kurangi ${label.toLowerCase()}`} className="!px-0" disabled={n <= 0} onClick={() => set(n - 1)}><Minus className={ic} /></Btn>
    <span className="flex items-center gap-1.5"><Gb id={gb} s={38} /><b className="w-4 text-center text-[18px] tabular-nums text-slate-900">{n}</b></span>
    <Btn title={`Tambah ${label.toLowerCase()}`} className="!px-0" disabled={n >= maks} onClick={() => set(n + 1)}><Plus className={ic} /></Btn>
  </div>
);
const DockImbang: React.FC = () => {
  const u = L.udara.use((s) => s);
  return (
    <>
      <Hitung label="Pohon" gb="alam:pohon" n={u.pohon} maks={I.MAKS_POHON} set={(pohon) => L.setUdara({ pohon })} />
      <Batas />
      <Hitung label="Mobil" gb="alam:mobil" n={u.mobil} maks={I.MAKS_MOBIL} set={(mobil) => L.setUdara({ mobil })} />
      <Batas />
      <Btn className={u.api ? 'bg-[var(--mod-tint)] !text-[var(--mod)]' : ''} onClick={() => L.setUdara({ api: !u.api })}><Flame className={ic} />{u.api ? 'Padamkan Api' : 'Bakar Sampah'}</Btn>
      <Catat />
    </>
  );
};
const DockKota: React.FC = () => {
  const { pilih, isi } = L.kota.use((s) => s);
  return (
    <>
      <Deret kecil value={pilih} options={I.SUMBER_ID.map((s) => ({ id: s, label: I.SUMBER[s].nama, gb: `kota:${s}${isi[s] === 'bersih' ? '2' : ''}` }))} beres={(s) => isi[s] === 'bersih'} onChange={(p) => L.kota.set({ pilih: p })} />
      <Batas />
      <Segment value={isi[pilih]} options={[{ id: 'kosong', label: 'Kosong' }, { id: 'cemar', label: 'Karbon' }, { id: 'bersih', label: 'Bersih' }]} onChange={(p) => L.setSumber(pilih, p)} />
      <Btn title="Jadikan semua bersih" className="max-[1100px]:!px-0" onClick={() => L.semuaBersih(I.SUMBER_ID.every((i) => isi[i] === 'bersih') ? 'cemar' : 'bersih')}><Leaf className={ic} /><span className="max-[1240px]:hidden">{I.SUMBER_ID.every((i) => isi[i] === 'bersih') ? 'Semua karbon' : 'Semua bersih'}</span></Btn>
      <Catat />
    </>
  );
};
const DockLaporan: React.FC = () => {
  const n = L.laporan.use((s) => Object.keys(s.isi).length);
  return (
    <>
      <span className="px-4 text-[15px] font-semibold text-slate-600">{n} dari 4 kegiatan tercatat</span>
      <Btn primary disabled={!n} onClick={() => void simpanLaporan()}><FileText className={ic} />Simpan Laporan (PNG)</Btn>
    </>
  );
};
const DOCK: Record<string, React.FC> = { zona: DockZona, dampak: DockDampak, toples: DockToples, faktor: DockFaktor, lensa: DockLensa, imbang: DockImbang, diorama: DockKota, laporan: DockLaporan };
export const Dock: React.FC = () => {
  const K = DOCK[useUi((s) => s.sub[s.activeModule])] ?? DockZona;
  return <K />;
};
