import React from 'react';
import { BatteryMedium, Cable, CloudSun, Droplet, DropletOff, Fan, Flame, Lightbulb, Moon, Play, Power, RotateCcw, Sun, Undo2, Wind } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';
import { useUi } from '../../store/uiStore';
import * as E from '../../math/energi';
import * as L from '../../store/labStore';
import { GAMBAR } from '../scenes/laporan';

/* The notebook: what is happening and why. The dock: the actions of this activity. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200 max-[1100px]:mx-0" />;
const isian = 'w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[15px] text-slate-800 outline-none focus:border-[var(--mod)]';
const Titik: React.FC<{ j: E.Jenis; sedikit?: boolean }> = ({ j, sedikit }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white px-2.5 py-0.5 text-[14px] font-bold" style={{ borderColor: E.ENERGI[j].warna, color: E.ENERGI[j].tinta }}>
    <span className="h-3 w-3 rounded-full" style={{ background: E.ENERGI[j].warna }} />
    {sedikit ? 'sedikit ' : ''}{E.ENERGI[j].nama}
  </span>
);
const Kemajuan: React.FC<{ label: string; n: number; dari: number }> = ({ label, n, dari }) => (
  <>
    <Baris label={label} kuat>{n} dari {dari}</Baris>
    <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--mod)] transition-all" style={{ width: `${(100 * n) / dari}%` }} /></div>
  </>
);
const Gb: React.FC<{ id: string; s?: number }> = ({ id, s = 34 }) => (id === 'angin' ? <Wind style={{ width: s * 0.8, height: s * 0.8 }} className="shrink-0 text-sky-600" /> : <img src={GAMBAR(id)} alt="" draggable={false} style={{ width: s, height: s }} className="shrink-0 object-contain" />);
const LEGENDA = 'Setiap warna butir adalah satu bentuk energi.';
const Legenda: React.FC = () => (
  <Blok title="Warna energi" say={`${LEGENDA} ${E.JENIS.map((j) => E.ENERGI[j].nama).join(', ')}.`}>
    <div className="flex flex-wrap gap-1.5 pb-2 pt-0.5">{E.JENIS.map((j) => <Titik key={j} j={j} />)}</div>
  </Blok>
);

/* ------------------------------------------------------------ notebook */
const PanelPeta: React.FC = () => {
  const { pilih, dilihat } = L.peta.use((s) => s);
  const t = pilih && E.TEMPAT[pilih];
  return (
    <>
      {t ? (
        <Blok title={t.nama} say={E.kalimatRadar(pilih)}>
          <Catatan>Sumber energi: <b className="text-slate-900">{t.sumber}</b></Catatan>
          <div className="flex flex-wrap items-center gap-1.5 pb-1.5">{t.hasil.map((j) => <Titik key={j} j={j} />)}</div>
          <Catatan>{t.info}</Catatan>
        </Blok>
      ) : (
        <Blok title="Lensa Radar Energi" say="Ketuk satu benda untuk melihat energi yang dihasilkannya.">
          <Catatan>Ketuk satu benda di rumah atau taman. Lensa akan memperlihatkan energi yang dihasilkannya.</Catatan>
        </Blok>
      )}
      <Blok title="Sudah diamati"><Kemajuan label="Benda" n={dilihat.length} dari={10} /></Blok>
      <Legenda />
    </>
  );
};
const PanelRak: React.FC = () => {
  const { isi, kata, pilih } = L.rak.use((s) => s);
  return (
    <>
      <Blok title="Kemajuan"><Kemajuan label="Sudah masuk laci" n={L.banyakRak(isi)} dari={E.totalRak} /></Blok>
      <Blok title={pilih ? E.RAK[pilih].nama : 'Petunjuk'} say={pilih ? `${E.RAK[pilih].nama} menghasilkan energi apa saja? Ketuk lacinya.` : 'Seret benda ke laci energi yang dihasilkannya. Satu benda bisa masuk ke lebih dari satu laci.'}>
        <Catatan>{pilih ? 'Menghasilkan energi apa saja? Ketuk laci yang cocok.' : 'Seret benda ke laci energi yang dihasilkannya, atau ketuk bendanya lalu lacinya.'}</Catatan>
        {!pilih && <Catatan>Satu benda bisa masuk ke lebih dari satu laci.</Catatan>}
      </Blok>
      {kata && <Blok title="Baru saja" say={kata}><Catatan>{kata}</Catatan></Blok>}
      <Blok title="Isi laci">
        {E.JENIS.map((j) => (
          <div key={j} className="flex min-h-9 items-center gap-2 text-[14.5px]">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: E.ENERGI[j].warna }} />
            <b className="w-[58px] shrink-0 text-slate-900">{E.ENERGI[j].nama}</b>
            <span className="leading-tight text-slate-600">{isi[j].map((id) => E.RAK[id].nama).join(', ') || '–'}</span>
          </div>
        ))}
      </Blok>
    </>
  );
};
const PanelMesin: React.FC = () => {
  const { id, on } = L.mesin.use((s) => s);
  const a = E.ALAT[id];
  return (
    <>
      <Blok title="Perubahan energi" say={E.kalimatUbah(id)}>
        <div className="flex items-center gap-3 py-1"><Gb id={id} s={76} />
          <div className="space-y-1.5">
            <Titik j={a.masuk} />
            <div className="pl-3 text-[13px] font-bold text-slate-500">berubah menjadi</div>
            <div className="flex flex-wrap gap-1.5">{a.hasil.map((j) => <Titik key={j} j={j} />)}{a.sedikit?.map((j) => <Titik key={j} j={j} sedikit />)}</div>
          </div>
        </div>
        <Catatan>{on ? E.kalimatUbah(id) : 'Nyalakan alatnya, lalu ikuti butir energinya.'}</Catatan>
      </Blok>
      <Blok title="Manfaatnya" say={a.guna}><Catatan>{a.guna}</Catatan></Blok>
      <Legenda />
    </>
  );
};
const PanelRantai: React.FC = () => {
  const s = L.rantai.use((x) => x);
  const kata = L.kataRantai(s);
  return (
    <>
      <Blok title="Rantai energi" say={s.on ? kata : 'Susun tiga benda, lalu tekan Alirkan.'}>
        <Catatan>{s.on ? kata : 'Energi yang keluar dari satu benda dipakai benda berikutnya. Susun rantaimu, lalu tekan Alirkan.'}</Catatan>
      </Blok>
      <Blok title="Yang dibutuhkan alat">
        {s.alat.map((a, i) => a && (
          <div key={i} className="flex min-h-11 items-center justify-between gap-2 text-[15px]"><span className="flex items-center gap-2 font-bold text-slate-800"><Gb id={a} />{E.ALAT[a].nama}</span><Titik j={E.ALAT[a].masuk} /></div>
        ))}
      </Blok>
      <Blok title="Coba juga"><Catatan>Makanan → Anak Berlari → Gitar</Catatan><Catatan>Angin → Kincir Angin → Televisi</Catatan></Blok>
    </>
  );
};
const Aman: React.FC<{ children: string }> = ({ children }) => <p className="mb-2 rounded-[10px] bg-amber-50 px-3 py-2 text-[14.5px] font-semibold leading-snug text-amber-900">{children}</p>;
const Langkah: React.FC<{ bahan: string; isi: string[]; aman?: string }> = ({ bahan, isi, aman }) => (
  <Blok title="Coba di rumah" say={`Siapkan ${bahan}. ${isi.join(' ')} ${aman ?? ''}`}>
    <Catatan><b className="text-slate-900">Bahan:</b> {bahan}.</Catatan>
    <ol className="space-y-1 pb-2 text-[15px] leading-snug text-slate-700">{isi.map((t, i) => <li key={t} className="flex gap-2"><b className="text-[var(--mod)]">{i + 1}.</b>{t}</li>)}</ol>
    {aman && <Aman>{aman}</Aman>}
  </Blok>
);
const PanelSpiral: React.FC = () => {
  const { nyala, jarak } = L.spiral.use((s) => s);
  const v = E.putarSpiral(nyala, jarak);
  const kata = nyala ? `Api memanaskan udara. Udara hangat naik dan memutar spiral. Pada jarak ${jarak} cm, putarannya ${E.cepatKata(v)}.` : 'Nyalakan lilinnya dan amati kertasnya.';
  return (
    <>
      <Blok title="Yang terjadi" say={kata}>
        <Baris label="Jarak dari api">{jarak} cm</Baris>
        <Baris label="Putaran spiral" kuat>{E.cepatKata(v)}</Baris>
        <Catatan>{kata}</Catatan>
      </Blok>
      <Langkah bahan="kertas, gunting, benang, lilin" isi={['Gunting kertas berbentuk spiral.', 'Gantung dengan benang.', 'Pegang jauh di atas lilin.']} aman="Minta bantuan orang dewasa. Kertas tidak boleh menyentuh api." />
    </>
  );
};
const PanelKaret: React.FC = () => {
  const p = L.karet.use((s) => s.petik);
  const nada = ['rendah', 'sedang', 'tinggi'];
  const kata = p ? `Karet ${E.KARET[p.i].nama.toLowerCase()} bergetar ${['pelan', 'lebih cepat', 'sangat cepat'][p.i]}. Bunyinya ${nada[p.i]}${p.kuat === 2 ? ' dan keras' : ' dan pelan'}.` : 'Petik setiap karet dan dengarkan bunyinya.';
  return (
    <>
      <Blok title="Yang terjadi" say={kata}><Catatan>{kata}</Catatan><Catatan>Gerak jari menggetarkan karet. Getaran itu menghasilkan bunyi.</Catatan></Blok>
      <Blok title="Bandingkan">{E.KARET.map((k, i) => <Baris key={k.nama} label={k.nama} warna={k.warna} kuat={p?.i === i}>nada {nada[i]}</Baris>)}</Blok>
      <Langkah bahan="kotak bekas, tiga karet gelang" isi={['Regangkan karet di atas kotak.', 'Petik satu per satu.', 'Tarik karet lebih kencang, lalu petik lagi.']} />
    </>
  );
};
const PanelBaterai: React.FC = () => {
  const s = L.listrik.use((x) => x);
  const a = E.arus(s);
  const lampu = s.beban === 'lampu';
  const kata = a ? `Baterai mengubah energi kimia menjadi listrik. ${lampu ? 'Lampu mengubahnya menjadi cahaya.' : 'Dinamo mengubahnya menjadi gerak.'}` : !s.sambung ? 'Listrik belum mengalir karena kabelnya lepas.' : 'Kabel sudah tersambung. Sekarang nyalakan sakelarnya.';
  return (
    <>
      <Blok title="Yang terjadi" say={kata}>
        <Baris label="Baterai">{s.baterai}</Baris>
        <Baris label={lampu ? 'Lampu' : 'Baling-baling'} kuat>{a === 0 ? (lampu ? 'padam' : 'diam') : a < 1 ? (lampu ? 'redup' : 'pelan') : lampu ? 'terang' : 'cepat'}</Baris>
        <Catatan>{kata}</Catatan>
      </Blok>
      <Langkah bahan="baterai, lampu kecil, kabel, sakelar" isi={['Sambungkan kabel dari baterai ke lampu.', 'Kembalikan kabel ke ujung baterai yang lain.', 'Tambah satu baterai dan bandingkan.']} aman="Pakai baterai saja. Jangan memakai stopkontak." />
    </>
  );
};
const PanelAngin: React.FC = () => {
  const { alat, tiup, catat, tarik } = L.angin.use((s) => s);
  if (alat === 'kincir') {
    const kata = tiup ? `Angin mendorong daun kincir sehingga berputar ${tiup < 3 ? 'pelan' : tiup < 5 ? 'cepat' : 'sangat cepat'}.` : 'Geser anginnya dan amati kincirnya.';
    return (
      <>
        <Blok title="Yang terjadi" say={kata}><Baris label="Putaran" kuat>{tiup ? `${E.putarKincir(tiup).toLocaleString('id-ID')} kali/detik` : 'diam'}</Baris><Catatan>{kata}</Catatan></Blok>
        <Langkah bahan="kertas warna, sedotan, jarum pentul" isi={['Gunting kertas dari empat sudut ke tengah.', 'Lipat ujungnya ke tengah.', 'Pasang pada sedotan, lalu tiup.']} aman="Minta bantuan orang dewasa saat memakai jarum." />
      </>
    );
  }
  const kata = catat.length > 1 ? 'Makin banyak tarikan, makin banyak energi tersimpan, dan mobil makin jauh.' : 'Tarik karetnya, lepas, lalu bandingkan jaraknya.';
  return (
    <>
      <Blok title="Hasil percobaan" say={kata}>
        {catat.map((c) => <Baris key={c.tarik} label={`${c.tarik} tarikan`} kuat={c.tarik === tarik}>{c.jarak} cm</Baris>)}
        <Catatan>{kata}</Catatan>
      </Blok>
      <Langkah bahan="kardus, empat tutup botol, karet gelang" isi={['Pasang tutup botol sebagai roda.', 'Lilitkan karet pada poros belakang.', 'Putar roda ke belakang, lalu lepaskan.']} />
    </>
  );
};
const PanelFoto: React.FC = () => {
  const { cahaya, air, catat, kering } = L.foto.use((s) => s);
  const kata = E.amatan(cahaya, air);
  const sel: Array<[string, boolean, number]> = [['Cahaya terang', catat.includes('terang'), 6], ['Cahaya redup', catat.includes('redup'), 2], ['Tempat gelap', catat.includes('gelap'), 0], ['Tanpa air', kering, 0]];
  return (
    <>
      <Blok title="Yang kuamati" say={kata}><Catatan>{kata}</Catatan></Blok>
      <Blok title="Gelembung oksigen">
        {sel.map(([a, ada, n]) => <Baris key={a} label={a}>{ada ? E.banyakKata(n) : <span className="font-semibold text-slate-400">belum dicoba</span>}</Baris>)}
      </Blok>
      <Blok title="Warna butir" say="Kuning cahaya, biru air, abu-abu karbon dioksida, hijau toska oksigen, jingga glukosa.">
        <div className="grid grid-cols-[auto_auto] gap-x-3 pb-1 text-[14.5px] font-semibold text-slate-700">
          {[['Cahaya', E.ENERGI.cahaya.warna], ['Air', '#2f8fe0'], ['Karbon dioksida', '#8b95a1'], ['Oksigen', '#35c4bb'], ['Glukosa', E.ENERGI.kimia.warna]].map(([t, c]) => <span key={t} className="flex min-h-7 items-center gap-2 whitespace-nowrap"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c }} />{t}</span>)}
        </div>
      </Blok>
    </>
  );
};
const PanelKartu: React.FC = () => {
  const kartu = L.foto.use((s) => s.kartu);
  return (
    <>
      <Blok title="Namaku"><input value={kartu.nama} maxLength={40} aria-label="Nama" placeholder="Tulis namamu" onChange={(e) => L.setKartu({ nama: e.target.value })} className={`${isian} mb-2 h-12`} /></Blok>
      {L.TANYA.map((q) => (
        <Blok key={q.id} title={q.tanya} say={q.tanya}>
          <textarea value={kartu[q.id]} rows={2} maxLength={160} aria-label={q.tanya} placeholder={q.contoh} onChange={(e) => L.setKartu({ [q.id]: e.target.value })} className={`${isian} resize-none py-2 leading-snug`} />
          <div className="flex flex-wrap gap-1.5 pb-2 pt-1">
            {q.bantu.map((b) => {
              const ada = kartu[q.id].toLowerCase().includes(b.toLowerCase());
              return <button key={b} type="button" disabled={ada} onClick={() => L.setKartu({ [q.id]: `${kartu[q.id].trim()}${kartu[q.id].trim() ? ', ' : ''}${b}`.slice(0, 160) })} className="min-h-12 rounded-[10px] bg-slate-100 px-3 text-[14px] font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-40">+ {b}</button>;
            })}
          </div>
        </Blok>
      ))}
    </>
  );
};
const PANEL: Record<string, React.FC> = { peta: PanelPeta, rak: PanelRak, mesin: PanelMesin, rantai: PanelRantai, spiral: PanelSpiral, karet: PanelKaret, baterai: PanelBaterai, angin: PanelAngin, lab: PanelFoto, kartu: PanelKartu };
export const Panel: React.FC = () => {
  const P = PANEL[useUi((s) => s.sub[s.activeModule])] ?? PanelPeta;
  return <P />;
};

/* ------------------------------------------------------------ dock */
/** Picture buttons: one row of things. */
function Deret<T extends string>({ value, options, onChange, kecil }: { value: T | null; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; kecil?: boolean }) {
  return (
    <div className="flex gap-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" title={o.label} aria-label={o.label} aria-pressed={o.id === value} onClick={() => onChange(o.id)} className={`flex h-14 ${kecil ? 'w-12' : 'w-14'} items-center justify-center rounded-[10px] transition max-[1100px]:w-12 ${o.id === value ? 'bg-[var(--mod-tint)] ring-2 ring-[var(--mod)]' : 'hover:bg-slate-100'}`}>
          <Gb id={o.id} s={kecil ? 36 : 42} />
        </button>
      ))}
    </div>
  );
}
const Geser: React.FC<{ label: string; nilai: string; min: number; max: number; step?: number; value: number; onChange: (n: number) => void }> = ({ label, nilai, min, max, step = 1, value, onChange }) => (
  <label className="flex items-center gap-3 px-3">
    <span className="whitespace-nowrap"><span className="block text-[11.5px] font-semibold leading-tight text-slate-500">{label}</span><span className="block min-w-[52px] text-[15px] font-bold leading-tight tabular-nums text-slate-800">{nilai}</span></span>
    <span className="w-[200px] max-[1100px]:w-[150px]"><input type="range" className="geser" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></span>
  </label>
);
const DockPeta: React.FC = () => {
  const { pilih } = L.peta.use((s) => s);
  return <Deret value={pilih} options={E.TEMPAT_ID.map((id) => ({ id, label: E.TEMPAT[id].nama }))} onChange={L.lihat} />;
};
const DockRak: React.FC = () => {
  const { pilih } = L.rak.use((s) => s);
  return <Deret value={pilih} options={E.RAK_ID.map((id) => ({ id, label: E.RAK[id].nama }))} onChange={L.pilihRak} />;
};
const DockMesin: React.FC = () => {
  const { id, on } = L.mesin.use((s) => s);
  const grup = E.PILIHAN_MESIN.find((g) => g.includes(id))!;
  return (
    <>
      <Deret value={grup[0]} options={E.PILIHAN_MESIN.map((g) => ({ id: g[0], label: g.map((x) => E.ALAT[x].nama).join(' atau ') }))} onChange={(x) => x !== grup[0] && L.pilihMesin(x)} />
      {grup.length > 1 && <><Batas /><Segment value={id} options={grup.map((x) => ({ id: x, label: E.ALAT[x].nama.replace(' Angin', '').replace(' Meja', '').replace(' Gas', '').replace('Televisi', 'TV') }))} onChange={L.pilihMesin} /></>}
      <Batas />
      <Btn primary onClick={L.nyalakan}><Power className={ic} />{E.ALAT[id].aksi[on ? 1 : 0]}</Btn>
    </>
  );
};
const DockRantai: React.FC = () => {
  const { sumber, alat, on } = L.rantai.use((s) => s);
  const [slot, setSlot] = React.useState<0 | 1 | 2>(0);
  const pilihan = slot === 0 ? (Object.keys(E.SUMBER) as E.RantaiSumber[]).map((id) => ({ id: id as string, label: E.SUMBER[id].nama })) : E.RANTAI_ALAT.map((id) => ({ id: id as string, label: E.ALAT[id].nama }));
  return (
    <>
      <Segment value={slot} options={[{ id: 0, label: 'Sumber' }, { id: 1, label: 'Alat 1' }, { id: 2, label: 'Alat 2' }]} onChange={(v) => setSlot(v as 0 | 1 | 2)} />
      <Batas />
      <Deret kecil value={slot === 0 ? sumber : alat[slot - 1]} options={pilihan} onChange={(id) => L.setRantai(slot, id)} />
      <Batas />
      <Btn primary onClick={L.alirkan}><Play className={ic} />{on ? 'Hentikan' : 'Alirkan'}</Btn>
    </>
  );
};
const DockSpiral: React.FC = () => {
  const { nyala, jarak } = L.spiral.use((s) => s);
  return (
    <>
      <Geser label="Jarak spiral" nilai={`${jarak} cm`} min={10} max={30} value={jarak} onChange={(j) => L.spiral.set({ jarak: j })} />
      <Batas />
      <Btn primary onClick={L.apiLilin}><Flame className={ic} />{nyala ? 'Padamkan Lilin' : 'Nyalakan Lilin'}</Btn>
    </>
  );
};
const DockKaret: React.FC = () => {
  const kuat = L.karet.use((s) => s.kuat);
  return (
    <>
      <Segment value={kuat} options={[{ id: 1, label: 'Petik pelan' }, { id: 2, label: 'Petik kuat' }]} onChange={(k) => L.karet.set({ kuat: k as 1 | 2 })} />
      <Batas />
      {E.KARET.map((k, i) => <Btn key={k.nama} title={`Petik karet ${k.nama.toLowerCase()}`} onClick={() => L.petik(i)}><span className="h-4 w-4 rounded-full" style={{ background: k.warna }} />{k.nama}</Btn>)}
    </>
  );
};
const DockBaterai: React.FC = () => {
  const s = L.listrik.use((x) => x);
  return (
    <>
      <Segment value={s.baterai} options={[{ id: 1, label: <><BatteryMedium className={ic} />1</>, title: '1 baterai' }, { id: 2, label: <><BatteryMedium className={ic} />2</>, title: '2 baterai' }]} onChange={(b) => L.setListrik({ baterai: b as 1 | 2 })} />
      <Segment value={s.beban} options={[{ id: 'lampu', label: <><Lightbulb className={ic} />Lampu</> }, { id: 'baling', label: <><Fan className={ic} />Baling</>, title: 'Baling-baling' }]} onChange={(beban) => L.setListrik({ beban })} />
      <Batas />
      <Btn glow={!s.sambung} onClick={() => L.setListrik({ sambung: !s.sambung })}><Cable className={ic} />{s.sambung ? 'Lepas Kabel' : 'Sambung Kabel'}</Btn>
      <Btn primary onClick={() => L.setListrik({ saklar: !s.saklar })}><Power className={ic} />{s.saklar ? 'Matikan' : 'Nyalakan'}</Btn>
    </>
  );
};
const DockAngin: React.FC = () => {
  const { alat, tiup, tarik, jalan, sampai } = L.angin.use((s) => s);
  const lari = jalan > 0 && !sampai;
  return (
    <>
      <Segment value={alat} options={[{ id: 'kincir', label: 'Kincir' }, { id: 'mobil', label: 'Mobil' }]} onChange={(a) => L.angin.set({ alat: a, tiup: 0, jalan: 0, sampai: false })} />
      <Batas />
      {alat === 'kincir' ? (
        <Geser label="Tiupan angin" nilai={['tidak ada', 'sepoi', 'pelan', 'sedang', 'kencang', 'sangat kencang'][tiup]} min={0} max={5} value={tiup} onChange={(n) => { if (!tiup && n) L.hembus(); L.angin.set({ tiup: n }); }} />
      ) : (
        <>
          <Geser label="Tarikan karet" nilai={`${tarik} kali`} min={1} max={5} value={tarik} onChange={(n) => L.angin.set({ tarik: n, jalan: 0, sampai: false })} />
          {sampai ? <Btn primary onClick={() => L.angin.set({ jalan: 0, sampai: false })}><Undo2 className={ic} />Ulangi</Btn> : <Btn primary disabled={lari} onClick={L.lepaskan}><Play className={ic} />Lepas!</Btn>}
        </>
      )}
    </>
  );
};
const DockFoto: React.FC = () => {
  const { cahaya, air } = L.foto.use((s) => s);
  return (
    <>
      <Segment value={cahaya} options={[{ id: 'gelap', label: <><Moon className={ic} />Gelap</>, title: 'Gelap: tutup kardus' }, { id: 'redup', label: <><CloudSun className={ic} />Redup</> }, { id: 'terang', label: <><Sun className={ic} />Terang</> }]} onChange={(c) => L.setFoto({ cahaya: c })} />
      <Batas />
      <Segment value={air ? 'cukup' : 'kering'} options={[{ id: 'kering', label: <><DropletOff className={ic} />Kering</>, title: 'Air: kering' }, { id: 'cukup', label: <><Droplet className={ic} />Cukup</>, title: 'Air: cukup' }]} onChange={(a) => L.setFoto({ air: a === 'cukup' })} />
      <span className="whitespace-nowrap px-3 text-[13px] font-semibold leading-tight text-slate-500 max-[1100px]:hidden">Karbon dioksida<br />dari udara sekitar</span>
    </>
  );
};
const DockKartu: React.FC = () => (
  <>
    <span className="whitespace-nowrap px-3 text-[15px] font-semibold text-slate-600">Tulis jawabanmu di buku catatan.</span>
    <Btn onClick={() => L.setKartu({ butuh: '', hasil: '', penting: '' })}><RotateCcw className={ic} />Tulis ulang</Btn>
  </>
);
const DOCK: Record<string, React.FC> = { peta: DockPeta, rak: DockRak, mesin: DockMesin, rantai: DockRantai, spiral: DockSpiral, karet: DockKaret, baterai: DockBaterai, angin: DockAngin, lab: DockFoto, kartu: DockKartu };
export const Dock: React.FC = () => {
  const D = DOCK[useUi((s) => s.sub[s.activeModule])] ?? DockPeta;
  return <D />;
};
