import React, { useRef, useState } from 'react';
import { Check, ChevronRight, Eraser, HandHeart, Image, Spotlight, Square, UserRound, UsersRound, ZoomOut } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import * as S from '../../store/labStore';
import * as W from '../../math/warga';
import { simpanKartu } from '../scenes/cetakan';
import { sasaran } from '../scenes/bersama';
import { foto } from './foto';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
/** A row that can be touched: a figure, a rule, a scene. */
const Butir: React.FC<{ on?: boolean; sudah?: boolean; ket?: string; onClick: () => void; children: React.ReactNode }> = ({ on, sudah, ket, onClick, children }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 text-left text-[15px] font-bold leading-tight transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
    <span>{children}{ket && <span className="block text-[12.5px] font-semibold text-slate-500">{ket}</span>}</span>
    {sudah && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="sudah dilihat" />}
  </button>
);
const Lencana: React.FC<{ warna: string; children: React.ReactNode }> = ({ warna, children }) => <span className="inline-flex items-center rounded-[7px] px-2.5 py-1 text-[13px] font-bold leading-tight text-white" style={{ background: warna }}>{children}</span>;
const TERTULIS = (a: W.AturanId) => (W.ATURAN[a].tertulis ? '#2f64a8' : '#8a5a1f');
const Kartunya: React.FC<{ warna: string; label: string; children: React.ReactNode }> = ({ warna, label, children }) => <div className="rounded-[10px] border-l-4 bg-slate-50 px-3 py-2" style={{ borderColor: warna }}><b className="block text-[13px] text-slate-500">{label}</b><span className="text-[15px] leading-snug text-slate-800">{children}</span></div>;
const PilihLingkungan: React.FC = () => {
  const di = S.wargaStore.use((s) => s.di);
  const jenis = S.interaksiStore.use((s) => s.jenis);
  const m = useUi((s) => s.activeModule);
  return <Segment<W.LingkunganId | 'x'> value={m === 'interaksi' && jenis ? 'x' : di} options={W.SEMUA_LINGKUNGAN.map((l) => ({ id: l, label: W.LINGKUNGAN[l].nama }))} onChange={(l) => S.pilihLingkungan(l as W.LingkunganId)} />;
};
const Tokohku: React.FC = () => {
  const aku = S.wargaStore.use((s) => s.aku);
  return <button type="button" title={`Tokohku: ${W.AKU[aku]}. Ganti tokoh`} aria-label="Ganti tokohku" onClick={S.gantiAku} className="flex h-16 items-center gap-2 whitespace-nowrap rounded-[10px] px-2 text-left transition hover:bg-slate-100"><img src={foto(aku)} alt="" draggable={false} className="h-14 w-12 object-contain" /><span className="max-[1100px]:hidden"><span className="block text-[11.5px] font-semibold leading-tight text-slate-500">Tokohku</span><b className="block text-[15px] leading-tight text-slate-800">{W.AKU[aku]}</b></span></button>;
};

/* ------------------------------------------------- 1 */
const PanelPeran: React.FC = () => {
  const { pilih, dilihat } = S.peranStore.use((s) => s);
  const { di, aku } = S.wargaStore.use((s) => s);
  const p = pilih && W.PERAN[pilih];
  const nama = (t: W.TokohId) => (t === W.akuDi(di) ? `Aku (${W.AKU[aku]})` : W.PERAN[t].nama);
  return (
    <>
      {p && pilih && (
        <Blok title={nama(pilih)} say={`${p.nama}. ${p.kedudukan}. Tugasnya: ${p.tugas.join('. ')}.`}>
          <Kartunya warna="var(--mod)" label="Peran (kedudukan)"><b>{p.kedudukan}</b></Kartunya>
          <b className="block pb-1 pt-2.5 text-[13px] text-slate-500">Tanggung jawab (kewajiban)</b>
          <ul className="space-y-1 pb-2">
            {p.tugas.map((t, i) => <li key={t}><button type="button" onClick={() => S.bacaTugas(pilih, i)} className="flex min-h-12 w-full items-center gap-2.5 rounded-[10px] px-2 text-left text-[15px] leading-snug text-slate-800 hover:bg-slate-100"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--mod-tint)] text-[13px] font-bold text-[var(--mod)]">{i + 1}</span>{t}</button></li>)}
          </ul>
        </Blok>
      )}
      <Blok title={`Siapa ${W.LINGKUNGAN[di].di}?`}>
        <div className="grid gap-1 pb-3">{W.tokohDi(di).filter((t) => t !== pilih).map((t) => <Butir key={t} sudah={dilihat.includes(t)} onClick={() => S.pilihTokoh(t)}>{nama(t)}</Butir>)}</div>
      </Blok>
    </>
  );
};
const DockPeran: React.FC = () => {
  const { pilih, sorot } = S.peranStore.use((s) => s);
  return (
    <>
      <PilihLingkungan />
      <Tokohku />
      {pilih && !sorot && <Btn title="Lihat semua tokoh" onClick={() => S.pilihTokoh(null)}><ZoomOut className={ic} /><span className="max-[1100px]:hidden">Lihat Semua</span></Btn>}
      <Btn primary onClick={S.sorotPeranku}>{sorot === 'jalan' ? <Square className={ic} /> : <Spotlight className={ic} />}{sorot === 'jalan' ? 'Berhenti' : 'Sorot Peranku'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const PanelAturan: React.FC = () => {
  const { pilih, abai, dilihat } = S.aturanStore.use((s) => s);
  const di = S.wargaStore.use((s) => s.di);
  const a = pilih && W.ATURAN[pilih];
  const q = a && a[abai ? 'abai' : 'taat'];
  const lengkap = (x: W.AturanId) => dilihat.includes(`${x}-taat`) && dilihat.includes(`${x}-abai`);
  return (
    <>
      {a && q && pilih && (
        <Blok title={a.nama} say={`${W.jenisAturan(pilih)}. ${a.asal}. ${q.sebab} Akibatnya, ${q.akibat}`}>
          <Lencana warna={TERTULIS(pilih)}>{W.jenisAturan(pilih)}</Lencana>
          <p className="py-1.5 text-[14px] text-slate-600">Asalnya: {a.asal}</p>
          <div className="grid gap-1.5">
            <Kartunya warna="#64748b" label="Sebab">{q.sebab}</Kartunya>
            <Kartunya warna={abai ? '#d97a1f' : '#2f9468'} label="Akibat">{q.akibat}</Kartunya>
          </div>
          <Catatan>{lengkap(pilih) ? 'Kamu sudah melihat keduanya. Mana yang kamu pilih? Mengapa?' : `Geser ke ${abai ? '“Ditaati”' : '“Diabaikan”'} untuk membandingkan akibatnya.`}</Catatan>
        </Blok>
      )}
      <Blok title={`Aturan ${W.LINGKUNGAN[di].di}`}>
        <div className="grid gap-1 pb-3">{W.aturanDi(di).filter((x) => x !== pilih).map((x) => <Butir key={x} sudah={lengkap(x)} ket={W.ATURAN[x].tertulis ? 'Tertulis' : 'Tidak tertulis'} onClick={() => S.pilihAturan(x)}>{W.ATURAN[x].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
const DockAturan: React.FC = () => {
  const { pilih, abai } = S.aturanStore.use((s) => s);
  return (
    <>
      <PilihLingkungan />
      <Segment<'taat' | 'abai'> value={abai ? 'abai' : 'taat'} options={[{ id: 'taat', label: 'Ditaati', title: 'Ditaati dengan tanggung jawab' }, { id: 'abai', label: 'Diabaikan', title: 'Aturan diabaikan' }]} onChange={(v) => S.gantiAbai(v === 'abai')} />
      {pilih && <Btn title="Lihat semua aturan" onClick={() => S.pilihAturan(null)}><ZoomOut className={ic} /><span className="max-[1100px]:hidden">Lihat Semua</span></Btn>}
    </>
  );
};

/* ------------------------------------------------- 3 */
const Pihak: React.FC<{ i: W.InteraksiId }> = ({ i }) => {
  const { pihak } = W.INTERAKSI[i];
  const { warna } = W.JENIS[W.jenisDari(i)];
  const banyak = [W.jenisDari(i) === 'kk', W.jenisDari(i) !== 'ii'];
  const satu = (k: 0 | 1) => { const I = banyak[k] ? UsersRound : UserRound; return <span className="flex flex-1 flex-col items-center rounded-[10px] px-1 py-1.5 text-center text-[13px] font-bold leading-tight text-white" style={{ background: warna[k] }}><I className="mb-0.5 h-5 w-5" />{pihak[k]}</span>; };
  return <div className="flex items-stretch gap-1.5 py-1.5">{satu(0)}<span className="self-center text-[20px] font-bold text-slate-500">↔</span>{satu(1)}</div>;
};
const PanelInteraksi: React.FC = () => {
  const { pilih, selisih, damai, jenis, dilihat } = S.interaksiStore.use((s) => s);
  const di = S.wargaStore.use((s) => s.di);
  const q = pilih && W.INTERAKSI[pilih];
  return (
    <>
      {q && pilih && (
        <Blok title={q.nama} say={selisih ? `${q.selisih} ${q.dampakSelisih}` : `${W.JENIS[W.jenisDari(pilih)].nama}. ${q.rukun} ${q.dampak}`}>
          <b className="text-[15px] text-[var(--mod)]">{W.JENIS[W.jenisDari(pilih)].nama}</b>
          <Pihak i={pilih} />
          {selisih ? (
            <>
              <Kartunya warna="#d97a1f" label="Perselisihan (disosiatif)">{q.selisih} {q.dampakSelisih}</Kartunya>
              <b className="block pb-1 pt-2 font-hand text-[19px] text-slate-900">Kartu Solusi Damai</b>
              <ol className="space-y-1 pb-1">{q.solusi.map((t, n) => <li key={t} className={`flex min-h-10 items-center gap-2 rounded-[9px] px-2 text-[14.5px] leading-tight ${n < damai ? 'bg-emerald-50 text-emerald-900' : n === damai ? 'bg-slate-100 font-bold text-slate-900' : 'text-slate-500'}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${n < damai ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'}`}>{n < damai ? '✓' : n + 1}</span>{t}</li>)}</ol>
              <Btn primary glow className="mb-2 w-full" onClick={S.langkahDamai}><HandHeart className={ic} />{damai ? 'Langkah berikutnya' : 'Ayo damaikan!'}</Btn>
            </>
          ) : (
            <div className="grid gap-1.5 pb-2"><Kartunya warna="#2f9468" label="Hubungan rukun (asosiatif)">{q.bentuk}</Kartunya><Kartunya warna="#64748b" label="Dampak">{q.dampak}</Kartunya></div>
          )}
        </Blok>
      )}
      <Blok title={jenis ? W.JENIS[jenis].nama : `Interaksi ${W.LINGKUNGAN[di].di}`} say={jenis ? W.JENIS[jenis].arti : undefined}>
        {jenis && !pilih && <Catatan>{W.JENIS[jenis].arti}</Catatan>}
        <div className="grid gap-1 pb-3">{W.adeganTampil(di, jenis).filter((x) => x !== pilih).map((x) => <Butir key={x} sudah={dilihat.includes(x)} ket={jenis ? W.LINGKUNGAN[W.lingkunganDari(x)].nama : W.JENIS[W.jenisDari(x)].nama} onClick={() => S.pilihInteraksi(x)}>{W.INTERAKSI[x].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
const DockInteraksi: React.FC = () => {
  const { pilih, selisih, jenis } = S.interaksiStore.use((s) => s);
  return (
    <>
      <PilihLingkungan />
      <Pilihan<W.JenisId | 'semua'> label="Jenis interaksi" value={jenis ?? 'semua'} tampil={jenis ? W.JENIS[jenis].pendek : 'Semua'} options={[{ id: 'semua', label: 'Semua jenis' }, ...W.SEMUA_JENIS.map((j) => ({ id: j, label: W.JENIS[j].nama }))]} onChange={(j) => S.pilihJenis(j === 'semua' ? null : j)} />
      <Segment<'rukun' | 'selisih'> value={selisih ? 'selisih' : 'rukun'} options={[{ id: 'rukun', label: 'Rukun', title: 'Hubungan rukun (asosiatif)' }, { id: 'selisih', label: 'Berselisih', title: 'Perselisihan (disosiatif)' }]} onChange={(v) => S.gantiSelisih(v === 'selisih')} />
      {pilih && <Btn title="Lihat semua adegan" onClick={() => S.pilihInteraksi(null)}><ZoomOut className={ic} /></Btn>}
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelKartu: React.FC = () => {
  const { isi, slot, nama } = S.kartuStore.use((s) => s);
  const [di, b] = W.bagiSlot(slot);
  const n = W.terisi(isi);
  const kotak = 'w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[15px] text-slate-900 outline-none focus:border-[var(--mod)]';
  return (
    <>
      <Blok title={`${W.LINGKUNGAN[di].nama}: ${W.BARIS[b].nama}`}>
        <Catatan>{W.BARIS[b].tanya} {W.LINGKUNGAN[di].di}? Pilih stiker, atau tulis sendiri.</Catatan>
        <textarea rows={2} aria-label="Tulis sendiri" placeholder="Tulis sendiri di sini…" maxLength={S.MAKS_TULIS} value={isi[slot].tulis} onChange={(e) => S.tulisSlot(e.target.value)} className={`${kotak} lab-scroll resize-none py-2 leading-snug`} />
        <div className="flex gap-1 py-1"><Btn className="flex-1 !px-2" disabled={!W.teksSlot(isi[slot])} onClick={S.kosongkanSlot}><Eraser className={ic} />Kosongkan</Btn><Btn className="flex-1 !px-2" disabled={n === 6} onClick={S.slotBerikut}>Berikutnya<ChevronRight className={ic} /></Btn></div>
      </Blok>
      <Blok title={`Kartuku (${n} dari 6)`}>
        <input aria-label="Namaku" placeholder="Nama panggilan (boleh kosong)" value={nama} onChange={(e) => S.tulisNama(e.target.value)} className={`${kotak} h-12`} />
        <p className="py-1.5 text-[12.5px] leading-snug text-slate-500">Tulisanmu hanya tersimpan di perangkat ini.</p>
        <Btn primary className="mb-3 w-full" glow={n === 6} disabled={!n} onClick={() => void simpanKartu()}><Image className={ic} />Simpan Kartu (PNG)</Btn>
      </Blok>
    </>
  );
};
/** A sticker: a tap puts it on the open place, or it is dragged to a stand on the table. */
const Stiker: React.FC<{ a: W.AksiId; on: boolean }> = ({ a, on }) => {
  const [bawa, setBawa] = useState<[number, number] | null>(null);
  const awal = useRef<[number, number] | null>(null);
  const geser = useRef(false);
  return (
    <button
      type="button"
      aria-label={W.AKSI[a].teks}
      aria-pressed={on}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => { awal.current = [e.clientX, e.clientY]; geser.current = false; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (!awal.current) return; if (geser.current || Math.hypot(e.clientX - awal.current[0], e.clientY - awal.current[1]) > 12) { geser.current = true; setBawa([e.clientX, e.clientY]); } }}
      onPointerCancel={() => { awal.current = null; geser.current = false; setBawa(null); }}
      onPointerUp={(e) => { awal.current = null; setBawa(null); if (geser.current) { const ke = sasaran.cari?.(e.clientX, e.clientY); if (ke) S.pakaiAksi(a, ke); } }}
      onClick={() => { if (geser.current) geser.current = false; else S.pakaiAksi(a); }}
      className={`flex h-[84px] w-[98px] max-[1100px]:w-[92px] max-[1100px]:text-[11.5px] flex-col items-center justify-end rounded-[10px] pb-1.5 text-[12.5px] font-bold leading-tight transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}
    >
      <img src={foto(a)} alt="" draggable={false} className="h-[60px] w-[84px] object-contain" />
      <span className="whitespace-nowrap">{PENDEK[a]}</span>
      {bawa && <img src={foto(a)} alt="" className="pointer-events-none fixed z-50 h-[110px] w-[140px] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-lg" style={{ left: bawa[0], top: bawa[1] }} />}
    </button>
  );
};
const DockKartu: React.FC = () => {
  const { slot, isi } = S.kartuStore.use((s) => s);
  const [di, b] = W.bagiSlot(slot);
  return (
    <>
      <Segment<W.BarisId> value={b} options={[{ id: 'peran', label: 'Tugas', title: W.BARIS.peran.nama }, { id: 'interaksi', label: 'Interaksi', title: W.BARIS.interaksi.nama }]} onChange={(x) => S.pilihSlot(W.slotDi(di, x))} />
      {W.aksiUntuk(slot).map((a) => <Stiker key={a} a={a} on={isi[slot].aksi === a && !isi[slot].tulis.trim()} />)}
      <Tokohku />
    </>
  );
};
const PENDEK: Record<W.AksiId, string> = { sapu: 'Menyapu', mainan: 'Rapikan mainan', adik: 'Temani adik', siram: 'Siram tanaman', cerita: 'Bercerita', pamit: 'Berpamitan', berbagi: 'Berbagi kue', kakek: 'Bantu Kakek', piket: 'Piket kelas', belajar: 'Rajin belajar', buku: 'Merawat buku', tepat: 'Tepat waktu', pinjam: 'Pinjamkan buku', salam: 'Salam ke Guru', kelompok: 'Belajar kelompok', bola: 'Bermain bola', buang: 'Buang sampah', bakti: 'Kerja bakti', seberang: 'Zebra cross', taman: 'Merawat taman', tetangga: 'Sapa tetangga', bawakan: 'Bawakan tas', jajan: 'Membeli jajan', rukun: 'Main bersama' };

const HALAMAN: Record<string, [React.FC, React.FC]> = { peran: [PanelPeran, DockPeran], aturan: [PanelAturan, DockAturan], interaksi: [PanelInteraksi, DockInteraksi], kartu: [PanelKartu, DockKartu] };
export const Panel: React.FC = () => { const [P] = HALAMAN[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = HALAMAN[useUi((s) => s.sub[s.activeModule])]; return <D />; };
