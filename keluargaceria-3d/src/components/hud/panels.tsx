import React from 'react';
import { ArrowRight, BookOpen, Check, Heart, HeartCrack, House, Image, Minus, Play, Plus, Presentation, Square, Volume2 } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { MAKS_HURUF, MAKS_KALIMAT, bacakanCerita, ceritaStore, dengarkanKartu, gantiSuasana, kartuStore, keLangkah, kenalStore, ketukBagian, mulaiPresentasi, pilihAvatar, pilihBingkai, pilihRuang, pilihTeman, rumahStore, tulisCerita, tulisKartu, ubahUmur, ucapkanTeman } from '../../store/labStore';
import * as K from '../../math/keluarga';
import { simpanCerita, simpanKartu } from '../scenes/cetakan';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
export const foto = (id: string) => `${import.meta.env.BASE_URL}assets/gambar/${id}.webp`;
const Main: React.FC<{ on: boolean }> = ({ on }) => (on ? <Square className="h-5 w-5 shrink-0" fill="currentColor" /> : <Play className={ic} fill="currentColor" />);

/* ------------------------------------------------- 1 */
const PanelIdentitas: React.FC = () => {
  const { teman, bagian, dilihat } = kenalStore.use((s) => s);
  const d = K.TEMAN[teman];
  return (
    <>
      <Blok title={`Kenalan dengan ${d.panggilan}`}>
        {K.SEMUA_BAGIAN.map((b) => (
          <button key={b} type="button" aria-pressed={bagian === b} onClick={() => ketukBagian(b)} className={`mb-1 flex min-h-16 w-full items-center gap-2 rounded-[10px] px-3 py-1.5 text-left transition ${bagian === b ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[13px] font-semibold text-slate-500">{K.BAGIAN[b].nama}</span>
              <b className="block text-[17px] text-slate-900">{dilihat.includes(b) ? (b === 'umur' ? `${d.umur} tahun` : d[b]) : '. . .'}</b>
            </span>
            {dilihat.includes(b) ? <Check className="h-5 w-5 shrink-0 text-emerald-600" /> : <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />}
          </button>
        ))}
      </Blok>
      {bagian && <Blok title="Kenapa penting?" say={`${K.BAGIAN[bagian].arti} ${K.BAGIAN[bagian].penting}`}><Catatan>{K.BAGIAN[bagian].arti} {K.BAGIAN[bagian].penting}</Catatan></Blok>}
    </>
  );
};
const DockIdentitas: React.FC = () => {
  const { teman, baca, dilihat } = kenalStore.use((s) => s);
  return (
    <>
      <Segment<K.TemanId> value={teman} onChange={pilihTeman} options={(['budi', 'siti'] as K.TemanId[]).map((t) => ({ id: t, title: K.TEMAN[t].panggilan, label: <><img src={foto(`av-${t}`)} alt="" draggable={false} className="h-14 w-12 object-contain" />{K.TEMAN[t].panggilan}</> }))} />
      <Btn primary glow={dilihat.length === 4 && !baca} onClick={ucapkanTeman}><Main on={!!baca} />{baca ? 'Berhenti' : 'Ucapkan Perkenalan'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const KOTAK = 'mt-0.5 block h-14 w-full select-text rounded-[10px] border-2 border-slate-300 bg-white px-3 text-[20px] font-bold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[var(--mod)]';
const Isian: React.FC<{ b: 'lengkap' | 'panggilan' | 'alamat'; contoh: string }> = ({ b, contoh }) => {
  const v = kartuStore.use((s) => s[b]);
  return (
    <label className="mb-2 block text-[14px] font-semibold text-slate-600">
      {K.BAGIAN[b].nama}
      <input id={`isi-${b}`} type="text" value={v} maxLength={MAKS_HURUF[b]} placeholder={contoh} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} onChange={(e) => tulisKartu(b, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className={KOTAK} />
    </label>
  );
};
const PanelKartu: React.FC = () => {
  const s = kartuStore.use((x) => x);
  return (
    <>
      <Blok title="Tentang aku">
        <Isian b="lengkap" contoh="Nama utuhmu" />
        <Isian b="panggilan" contoh="Kamu dipanggil siapa?" />
        <div className="mb-2 text-[14px] font-semibold text-slate-600">
          Umur
          <div className="mt-0.5 flex items-center justify-between rounded-[12px] bg-slate-100 p-1">
            <Btn title="Umur kurang satu" className="bg-white" disabled={s.umur <= K.UMUR_MIN} onClick={() => ubahUmur(-1)}><Minus className="h-6 w-6" /></Btn>
            <span className="text-[20px] font-bold tabular-nums text-slate-900">{s.umur} tahun</span>
            <Btn title="Umur tambah satu" className="bg-white" disabled={s.umur >= K.UMUR_MAKS} onClick={() => ubahUmur(1)}><Plus className="h-6 w-6" /></Btn>
          </div>
        </div>
        <Isian b="alamat" contoh="Jalan atau desamu" />
        <Btn className="mt-1 w-full border-2 border-slate-200" onClick={() => void simpanKartu()}><Image className={ic} />Simpan Kartu (PNG)</Btn>
      </Blok>
      <p className="pb-2 text-[13px] leading-snug text-slate-500">Tulisanmu hanya ada di perangkat ini dan terhapus saat halaman ditutup.</p>
    </>
  );
};
const DockKartu: React.FC = () => {
  const s = kartuStore.use((x) => x);
  return (
    <>
      <Pilihan<K.AvatarId> label="Avatarku" value={s.avatar} options={K.SEMUA_AVATAR.map((a) => ({ id: a, label: K.AVATAR[a], gambar: foto(`av-${a}`) }))} onChange={pilihAvatar} />
      <div role="group" aria-label="Warna bingkai" className="flex gap-1 rounded-[12px] bg-slate-100 p-1">
        {K.SEMUA_BINGKAI.map((b) => (
          <button key={b} type="button" title={`Bingkai ${K.BINGKAI[b].nama}`} aria-label={`Bingkai ${K.BINGKAI[b].nama}`} aria-pressed={s.bingkai === b} onClick={() => pilihBingkai(b)} className={`flex h-16 w-16 items-center justify-center rounded-[9px] transition ${s.bingkai === b ? 'bg-white shadow-[0_1px_3px_rgba(20,20,19,0.18)]' : 'hover:bg-white/60'}`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: K.BINGKAI[b].warna }}>{s.bingkai === b && <Check className="h-6 w-6 text-white" strokeWidth={3} />}</span>
          </button>
        ))}
      </div>
      <Btn primary glow={!K.kosong(s).length && !s.baca} onClick={dengarkanKartu}><Main on={!!s.baca} />{s.baca ? 'Berhenti' : <span>Dengarkan<span className="max-[1100px]:hidden"> Perkenalanku</span></span>}</Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const PanelRumah: React.FC = () => {
  const { ruang, acuh, dilihat } = rumahStore.use((s) => s);
  const dua = K.SEMUA_RUANG.some((r) => dilihat.includes(`${r}-sayang`) && dilihat.includes(`${r}-acuh`));
  return (
    <>
      <Blok title={acuh ? 'Kalau acuh, rasanya…' : 'Kalau disayang, rasanya…'}>
        {K.SEMUA_RUANG.map((r) => (
          <button key={r} type="button" aria-pressed={ruang === r} onClick={() => pilihRuang(r)} className={`mb-1 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-3 py-1.5 text-left transition ${ruang === r ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
            {acuh ? <HeartCrack className="h-7 w-7 shrink-0 text-slate-400" /> : <Heart className="h-7 w-7 shrink-0 text-rose-500" fill={dilihat.includes(`${r}-sayang`) ? 'currentColor' : 'none'} />}
            <span className="min-w-0 flex-1 leading-tight"><span className="block text-[13px] font-semibold text-slate-500">{K.RUANG[r].nama}</span><b className="block text-[16px] text-slate-900">{acuh ? K.RUANG[r].rasaAcuh : K.RUANG[r].rasa}</b></span>
          </button>
        ))}
      </Blok>
      <Blok title="Mengapa penting?" say={dua ? K.PENTING : 'Bandingkan kedua suasana. Rumah mana yang membuatmu nyaman?'}><Catatan>{dua ? K.PENTING : 'Bandingkan kedua suasana. Rumah mana yang membuatmu nyaman?'}</Catatan></Blok>
    </>
  );
};
const DockRumah: React.FC = () => {
  const { ruang, acuh } = rumahStore.use((s) => s);
  return (
    <>
      <Segment<string> value={acuh ? 'acuh' : 'sayang'} onChange={(v) => gantiSuasana(v === 'acuh')} options={[{ id: 'sayang', title: 'Dengan Kasih Sayang', label: <><Heart className={`${ic} text-rose-500`} fill="currentColor" />Dengan Kasih Sayang</> }, { id: 'acuh', title: 'Jika Bertengkar atau Acuh', label: <><HeartCrack className={ic} />Jika Bertengkar / Acuh</> }]} />
      <Btn disabled={!ruang} onClick={() => pilihRuang(null)}><House className={ic} />Seluruh rumah</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelCerita: React.FC = () => {
  const s = ceritaStore.use((x) => x);
  const NAMA = { 1: 'Siapa', 2: 'Melakukan apa', 3: 'Perasaanku' } as const;
  return (
    <>
      <Blok title="Ceritaku">
        {([1, 2, 3] as K.Panel[]).map((p) => (
          <button key={p} type="button" aria-pressed={s.langkah === p} onClick={() => keLangkah(p)} className={`mb-1 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-3 py-1.5 text-left transition ${s.langkah === p ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[17px] font-bold ${K.kalimatPanel(p, s) ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{K.kalimatPanel(p, s) ? <Check className="h-5 w-5" strokeWidth={3} /> : p}</span>
            <span className="min-w-0 flex-1 leading-tight"><span className="block text-[13px] font-semibold text-slate-500">{NAMA[p]}</span><b className="block text-[15.5px] text-slate-900">{K.kalimatPanel(p, s) || 'Belum dipilih'}</b></span>
          </button>
        ))}
        <label className="mt-1 block text-[14px] font-semibold text-slate-600">
          Kalimatku sendiri (boleh kosong)
          <textarea id="isi-cerita" value={s.kalimat} rows={2} maxLength={MAKS_KALIMAT} placeholder="Aku sayang keluargaku" autoComplete="off" spellCheck={false} onChange={(e) => tulisCerita(e.target.value.replace(/\n/g, ' '))} className={`${KOTAK} !h-auto resize-none py-1.5 !text-[17px] leading-snug`} />
        </label>
      </Blok>
      <Btn primary className="w-full" disabled={!K.siap(s)} glow={K.siap(s)} onClick={mulaiPresentasi}><Presentation className={ic} />Tampilkan Layar Penuh</Btn>
      <Btn className="mb-2 w-full border-2 border-slate-200" disabled={!K.siap(s)} onClick={() => void simpanCerita()}><Image className={ic} />Simpan Ceritaku (PNG)</Btn>
    </>
  );
};
const DockCerita: React.FC = () => {
  const s = ceritaStore.use((x) => x);
  const isi = !!K.kalimatPanel(s.langkah, s);
  return (
    <>
      <Segment<number> value={s.langkah} onChange={(v) => keLangkah(v as K.Panel)} options={[{ id: 1, label: '1. Siapa' }, { id: 2, label: '2. Momen' }, { id: 3, label: '3. Perasaan' }]} />
      {s.langkah < 3 ? <Btn disabled={!isi} glow={isi} onClick={() => keLangkah((s.langkah + 1) as K.Panel)}>Lanjut<ArrowRight className={ic} /></Btn> : null}
      <Btn primary={s.langkah === 3} disabled={!s.anggota.length} onClick={bacakanCerita}>{s.baca ? <Main on /> : <BookOpen className={ic} />}{s.baca ? 'Berhenti' : 'Bacakan'}</Btn>
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { identitas: [PanelIdentitas, DockIdentitas], kartu: [PanelKartu, DockKartu], rumah: [PanelRumah, DockRumah], cerita: [PanelCerita, DockCerita] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
