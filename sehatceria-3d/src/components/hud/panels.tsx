import React from 'react';
import { Bed, Bike, Check, Droplets, GlassWater, Hand, Image, Lightbulb, Moon, Play, SoapDispenserDroplet, Sparkles, Square, Sun, Undo2, Volume2, Wand2, Waves } from 'lucide-react';
import { Blok, Btn, Catatan, Segment } from './ui';
import { ambilPasta, bacakanJadwal, bantuJanji, bantuPiring, bantuSampah, berhentiGosok, cuciStore, gerakStore, gigiStore, janjiStore, kumur, langkah, mulaiSisi, pilihGerak, pilihJam, piringStore, sampahStore, taruhJanji, taruhMakanan, tidurStore, tuangAir, ucapTidur } from '../../store/labStore';
import * as S from '../../math/sehat';
import { sayText } from '../../math/speech';
import { useUi } from '../../store/uiStore';
import { simpanPoster } from '../scenes/poster';

/* Notebook page (right) and dock (bottom) of every activity. */

const ASET = `${import.meta.env.BASE_URL}assets/`;
export const foto = (k: S.KebiasaanId) => `${ASET}kebiasaan/${S.KEBIASAAN[k].gambar}.webp`;
export const fotoMakanan = (m: S.MakananId) => `${ASET}makanan/${m}.webp`;
const ic = 'h-6 w-6 shrink-0';
const Bar: React.FC<{ n: number; warna?: string }> = ({ n, warna = '#2f9468' }) => <span className="block h-3 flex-1 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.round(n * 100)}%`, background: warna }} /></span>;
const Centang: React.FC<{ ya: boolean; no?: number }> = ({ ya, no }) => <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${ya ? 'bg-[#2f9468] text-white' : 'bg-slate-200 text-slate-600'}`}>{ya ? <Check className="h-4 w-4" strokeWidth={3.5} /> : no}</span>;

/* ------------------------------------------------- 1A */
const PanelCuci: React.FC = () => {
  const { selesai, kini } = cuciStore.use((s) => s);
  const lensa = useUi((s) => s.lensa);
  const sisa = S.kumanSisa(selesai);
  return (
    <>
      <Blok title="Langkah cuci tangan" say="Buka keran, ambil sabun, gosok telapak, punggung, dan sela jari, bilas, lalu keringkan.">
        {S.SEMUA_LANGKAH.map((l, i) => (
          <button key={l} type="button" onClick={() => sayText(S.LANGKAH[l].kalimat)} className={`flex min-h-10 w-full items-center gap-2.5 rounded-[9px] px-2 text-left text-[16px] font-bold transition ${kini === l ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}><Centang ya={selesai.includes(l)} no={i + 1} />{S.LANGKAH[l].nama}</button>
        ))}
      </Blok>
      <Blok title="Kuman tersisa">
        <p className="flex items-center gap-3 text-[16px] text-slate-700"><b className="text-[30px] leading-none text-slate-900">{lensa ? sisa : '?'}</b>{lensa ? (sisa ? 'Kuman hilang saat digosok dengan sabun.' : 'Tanganmu sudah bebas kuman!') : 'Nyalakan lensa kuman untuk melihatnya.'}</p>
      </Blok>
    </>
  );
};
const IKON: Record<S.LangkahId, React.FC<{ className?: string }>> = { air: Droplets, sabun: SoapDispenserDroplet, telapak: Hand, punggung: Hand, sela: Hand, bilas: Waves, handuk: Sparkles };
const DockCuci: React.FC = () => {
  const { selesai, kini } = cuciStore.use((s) => s);
  const mau = S.langkahBerikut(selesai);
  return (
    <>
      {S.SEMUA_LANGKAH.map((l) => {
        const I = IKON[l];
        const on = kini === l || (!kini && mau === l);
        return (
          <button key={l} type="button" aria-label={S.LANGKAH[l].nama} onClick={() => langkah(l)} className={`relative flex h-16 min-w-[84px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 text-[14px] font-bold transition max-[900px]:min-w-16 ${on ? `bg-[var(--mod)] text-white ${kini ? '' : 'ajak'}` : 'text-slate-700 hover:bg-slate-100'}`}>
            <I className="h-6 w-6" />{S.LANGKAH[l].nama}
            {selesai.includes(l) && <span className="absolute right-1.5 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#2f9468] text-white"><Check className="h-3 w-3" strokeWidth={4} /></span>}
          </button>
        );
      })}
    </>
  );
};

/* ------------------------------------------------- 1B */
const PanelGigi: React.FC = () => {
  const { gosok, sisi } = gigiStore.use((s) => s);
  return (
    <>
      <Blok title="Gigi yang digosok" say="Gosok gigi depan, atas, bawah, dan belakang.">
        {S.SEMUA_SISI.map((x) => (
          <button key={x} type="button" onClick={() => mulaiSisi(x, true)} className={`flex min-h-12 w-full items-center gap-2.5 rounded-[9px] px-2 text-left text-[16px] font-bold ${sisi === x ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}><span className="w-[84px]">{S.SISI[x].nama}</span><Bar n={gosok[x]} /><Centang ya={gosok[x] >= 1} /></button>
        ))}
      </Blok>
      <Blok title="Gosok gigi dua kali sehari" say="Gosok gigi dua kali sehari: pagi setelah sarapan, dan malam sebelum tidur.">
        {([['pagi', Sun, 'Pagi, setelah sarapan'], ['malam', Moon, 'Malam, sebelum tidur']] as const).map(([w, I, t]) => (
          <p key={w} className="mb-1.5 flex min-h-12 items-center gap-3 rounded-[10px] px-3 text-[16px] font-bold text-slate-800" style={{ background: `${S.WAKTU[w].warna}55` }}><I className={ic} />{t}</p>
        ))}
      </Blok>
    </>
  );
};
const DockGigi: React.FC = () => {
  const { pasta, gosok, sisi, sendiri, kumur: sudah } = gigiStore.use((s) => s);
  const bersih = S.gigiBersih(gosok);
  return (
    <>
      <Btn primary={!pasta && (!bersih || sudah)} glow={!pasta && !bersih} onClick={ambilPasta}><SoapDispenserDroplet className={ic} />Pasta Gigi</Btn>
      {S.SEMUA_SISI.map((x) => (
        <button key={x} type="button" aria-pressed={sisi === x} onClick={() => (sisi === x && sendiri ? berhentiGosok() : mulaiSisi(x, true))} className={`relative h-16 min-w-[78px] rounded-[10px] px-3 text-[15px] font-bold transition ${sisi === x ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}>
          {S.SISI[x].nama}
          <span className="absolute inset-x-2.5 bottom-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><span className="block h-full bg-[#2f9468]" style={{ width: `${gosok[x] * 100}%` }} /></span>
        </button>
      ))}
      <Btn primary={bersih && !sudah} glow={bersih && !sudah} onClick={kumur}><GlassWater className={ic} />Kumur</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const PanelPiring: React.FC = () => {
  const { di, air } = piringStore.use((s) => s);
  return (
    <Blok title="Isi piringku" say={S.SEMUA_GOLONGAN.map((g) => S.GOLONGAN[g].manfaat).join(' ')}>
      {S.SEMUA_GOLONGAN.map((g) => {
        const isi = S.isiZona(di, g);
        return (
          <button key={g} type="button" onClick={() => sayText(`${S.GOLONGAN[g].nama}. ${S.GOLONGAN[g].manfaat}`)} className="mb-1.5 flex min-h-[70px] w-full items-center gap-2 rounded-[10px] px-2.5 text-left hover:brightness-95" style={{ background: `${S.GOLONGAN[g].warna}80` }}>
            <span className="min-w-0 flex-1 leading-tight"><b className="block text-[16px]" style={{ color: S.GOLONGAN[g].tua }}>{S.GOLONGAN[g].nama}</b><span className="text-[14px] text-slate-700">{S.GOLONGAN[g].manfaat}</span></span>
            {isi.map((m) => <img key={m} src={fotoMakanan(m)} alt={S.MAKANAN[m].nama} className="h-12 w-12 object-contain" />)}
            <Centang ya={isi.length > 0} />
          </button>
        );
      })}
      <button type="button" onClick={() => sayText('Air putih membuat tubuh segar.')} className="flex min-h-[60px] w-full items-center gap-2 rounded-[10px] bg-[#cfeaf8] px-2.5 text-left hover:brightness-95">
        <span className="flex-1 leading-tight"><b className="block text-[16px] text-[#1b5f94]">Air Putih</b><span className="text-[14px] text-slate-700">Air membuat tubuh segar.</span></span>
        {Array.from({ length: air }, (_, i) => <GlassWater key={i} className="h-7 w-7 text-[#2a7fb8]" />)}<Centang ya={air > 0} />
      </button>
    </Blok>
  );
};
const DockPiring: React.FC = () => {
  const { di, air, akhir } = piringStore.use((s) => s);
  const n = S.terisi(di).length + (air ? 1 : 0);
  return (
    <>
      <span className="px-4 text-[17px] font-bold text-slate-700">{n === 5 ? 'Piringmu seimbang!' : `${n} dari 5 bagian`}</span>
      <Btn primary={!air && S.terisi(di).length === 4} glow={!air && S.terisi(di).length === 4} onClick={tuangAir}><GlassWater className={ic} />Air Putih</Btn>
      <Btn disabled={!akhir || akhir === 'air' || !di.includes(akhir)} onClick={() => akhir && akhir !== 'air' && taruhMakanan(akhir)}><Undo2 className={ic} />Kembalikan</Btn>
      <Btn disabled={n === 5} onClick={bantuPiring}><Wand2 className={ic} />Bantu satu</Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const PanelGerak: React.FC = () => {
  const { isi, kini } = gerakStore.use((s) => s);
  const n = S.bugar(isi);
  return (
    <>
      <Blok title="Kebugaran tubuh" say="Bergerak setiap hari membuat tubuh bugar.">
        <div className="flex items-center gap-3 py-1"><Bar n={n} warna="#e8654f" /><b className="w-14 text-right text-[18px] tabular-nums text-slate-900">{Math.round(n * 100)}%</b></div>
        {S.SEMUA_GERAK.map((g) => <button key={g} type="button" onClick={() => pilihGerak(g)} className={`flex min-h-12 w-full items-center gap-2.5 rounded-[9px] px-2 text-left text-[16px] font-bold ${kini === g ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}><span className="w-[104px]">{S.GERAK[g].nama}</span><Bar n={isi[g]} /><Centang ya={isi[g] >= 1} /></button>)}
      </Blok>
      <Blok title="Ayo ikut!" say="Berdiri, lalu tirukan gerakan temanmu di meja."><Catatan>Berdiri, lalu tirukan gerakan temanmu di meja.</Catatan></Blok>
    </>
  );
};
const DockGerak: React.FC = () => {
  const kini = gerakStore.use((s) => s.kini);
  const I = { senam: Hand, sepeda: Bike, tali: Waves };
  return <>{S.SEMUA_GERAK.map((g) => { const X = I[g]; return <Btn key={g} primary={kini === g} onClick={() => pilihGerak(g)}>{kini === g ? <Square className="h-5 w-5 shrink-0" fill="currentColor" /> : <X className={ic} />}{S.GERAK[g].nama}</Btn>; })}</>;
};
const PanelTidur: React.FC = () => {
  const jam = tidurStore.use((s) => s.jam);
  const n = S.lamaTidur(jam);
  const k = S.keadaan(jam);
  return (
    <>
      <Blok title="Lama tidurku">
        <p className="text-[17px] text-slate-700"><b className="mr-2 text-[38px] leading-none text-slate-900">{n}</b>jam</p>
        <p className="mt-1 text-[16px] font-bold" style={{ color: k === 'segar' ? '#25784f' : k === 'agak' ? '#94540a' : '#a13a2a' }}>{S.KEADAAN[k].nama}</p>
        <Btn className="mt-2 w-full" onClick={ucapTidur}><Volume2 className={ic} />Bacakan</Btn>
      </Blok>
      <Blok title="Tahukah kamu?" say="Anak seusiamu perlu tidur sembilan sampai dua belas jam setiap malam."><Catatan>Anak seusiamu perlu tidur 9 sampai 12 jam setiap malam.</Catatan></Blok>
    </>
  );
};
const DockTidur: React.FC = () => {
  const jam = tidurStore.use((s) => s.jam);
  return (
    <>
      <span className="flex items-center gap-2 px-3 text-[16px] font-bold text-slate-700"><Bed className={ic} />Tidur jam</span>
      <Segment<number> value={jam} onChange={pilihJam} options={S.JAM_TIDUR.map((j) => ({ id: j, label: `${j - 12} malam`, title: `Tidur ${S.jamDua(j)}` }))} />
    </>
  );
};
const PanelSampah: React.FC = () => {
  const di = sampahStore.use((s) => s.di);
  return (
    <>
      <Blok title="Isi tong sampah">
        {S.SEMUA_TONG.map((t) => {
          const isi = di.filter((x) => S.SAMPAH[x].tong === t);
          return (
            <button key={t} type="button" onClick={() => sayText(`Tong ${S.TONG[t].nama.toLowerCase()}. ${S.TONG[t].kalimat}`)} className="mb-1.5 flex min-h-16 w-full items-center gap-2 rounded-[10px] px-3 py-1.5 text-left hover:brightness-95" style={{ background: `${S.TONG[t].warna}38` }}>
              <span className="min-w-0 flex-1 leading-tight"><b className="block text-[16px]" style={{ color: S.TONG[t].tua }}>{S.TONG[t].nama}</b><span className="text-[14px] text-slate-700">{isi.length ? isi.map((x) => S.SAMPAH[x].nama).join(', ') : 'Masih kosong'}</span></span>
              <b className="text-[22px] text-slate-800">{isi.length}</b>
            </button>
          );
        })}
      </Blok>
      <Blok title="Kenapa harus bersih?" say="Lalat suka sampah dan bisa membawa kuman ke makanan."><Catatan>Lalat suka sampah dan bisa membawa kuman ke makanan.</Catatan></Blok>
    </>
  );
};
const DockSampah: React.FC = () => {
  const { di } = sampahStore.use((s) => s);
  const n = S.SEMUA_SAMPAH.length;
  return (
    <>
      <span className="px-4 text-[17px] font-bold text-slate-700">{di.length} dari {n} sampah</span>
      <Btn disabled={di.length === n} onClick={bantuSampah}><Wand2 className={ic} />Bantu satu</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelDisiplin: React.FC = () => {
  const { di, main, akhir } = janjiStore.use((s) => s);
  return (
    <Blok title="Jadwal sehatku">
      {S.SEMUA_WAKTU.map((w) => {
        const isi = S.isiWaktu(di, w);
        return (
          <button key={w} type="button" onClick={() => sayText(isi.length ? isi.map((k) => S.janji(k, w)).join(' ') : `${S.WAKTU[w].nama} hari masih kosong.`)} className="mb-1.5 flex min-h-16 w-full items-center gap-2 rounded-[10px] py-1.5 pl-2.5 pr-1 text-left hover:brightness-95" style={{ background: `${S.WAKTU[w].warna}40` }}>
            <span className="w-[52px] shrink-0 text-[16px] font-bold" style={{ color: S.WAKTU[w].tua }}>{S.WAKTU[w].nama}</span>
            <span className="flex min-w-0 flex-1 flex-wrap">{isi.map((k) => <img key={k} src={foto(k)} alt={S.KEBIASAAN[k].nama} title={S.KEBIASAAN[k].nama} className={`h-11 w-[52px] rounded-[7px] object-contain ${main >= 0 && akhir === k ? 'bg-white outline outline-2 outline-[var(--mod)]' : ''}`} />)}</span>
            <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />
          </button>
        );
      })}
      <Btn className="mt-1 w-full" disabled={!Object.keys(di).length} onClick={() => void simpanPoster()}><Image className={ic} />Simpan Poster</Btn>
    </Blok>
  );
};
const DockDisiplin: React.FC = () => {
  const { di, pilih, akhir, main } = janjiStore.use((s) => s);
  const n = Object.keys(di).length;
  if (pilih) return <><span className="px-3 text-[16px] font-bold text-slate-700">{S.KEBIASAAN[pilih].nama}:</span>{S.SEMUA_WAKTU.map((w) => <button key={w} type="button" onClick={() => taruhJanji(pilih, w)} className="h-16 min-w-20 rounded-[10px] px-3 text-[16px] font-bold text-slate-900 transition active:scale-95" style={{ background: S.WAKTU[w].warna }}>{S.WAKTU[w].nama}</button>)}</>;
  return (
    <>
      <Btn disabled={!akhir || !di[akhir] || main >= 0} onClick={() => akhir && taruhJanji(akhir, null)}><Undo2 className={ic} />Kembalikan</Btn>
      <Btn disabled={n === S.SEMUA_KEBIASAAN.length || main >= 0} onClick={bantuJanji}><Lightbulb className={ic} />Bantu satu</Btn>
      <Btn primary disabled={!n} glow={n > 3 && main < 0} onClick={bacakanJadwal}>{main >= 0 ? <Square className="h-5 w-5 shrink-0" fill="currentColor" /> : <Play className={ic} fill="currentColor" />}{main >= 0 ? 'Berhenti' : 'Bacakan Jadwalku!'}</Btn>
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { cuci: [PanelCuci, DockCuci], gigi: [PanelGigi, DockGigi], piring: [PanelPiring, DockPiring], gerak: [PanelGerak, DockGerak], tidur: [PanelTidur, DockTidur], sampah: [PanelSampah, DockSampah], disiplin: [PanelDisiplin, DockDisiplin] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
