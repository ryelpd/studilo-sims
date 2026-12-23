import React from 'react';
import { ArrowLeft, ArrowRight, Check, Combine, Hand, ImageDown, Layers, Plus, Scissors, Square } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { ANGKA, ARAH, BACA, BENDA, CARA, JENIS, JUMLAH, SEMUA_ARAH, SEMUA_BENDA, besar, caraEmpat, diNampan, lebar, type Arah, type Bagi, type BendaId, type JenisId } from '../../math/pecahan';
import { arah2, atur3, bagikan3, cara2, cek1, geser1, kalimat1, kalimat2, kalimat3, kalimat4, kembali4, langkah1, memotong2, pilih1, pilih4, pilihBenda2, potong1, potong2, sama1, satukan1, satukan2, tumpuk4, useAdil, useBanding, useKumpul, useUtuh } from '../../store/labStore';
import { simpanKartu } from '../scenes/kartu';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of each module. */

const ic = 'h-5 w-5';
const Pecah: React.FC<{ n: Bagi }> = ({ n }) => <span className="pecah text-[56px] font-bold leading-none text-[var(--mod)]"><b>1</b><b>{n}</b></span>;
/** The big symbol with its two names, or the reason why there is none yet. */
const Simbol: React.FC<{ n: Bagi | null; say: string; children: React.ReactNode }> = ({ n, say, children }) => (
  <Blok title="Pecahannya" say={say}>
    <div className="flex min-h-[132px] items-center gap-5">
      {n ? <Pecah n={n} /> : <span className="flex h-[112px] w-[64px] shrink-0 items-center justify-center rounded-[10px] border-2 border-dashed border-slate-300 text-[34px] font-bold text-slate-400">?</span>}
      <div className="text-[15px] leading-snug text-slate-700">{children}</div>
    </div>
  </Blok>
);
const nama = (n: Bagi) => <><b className="block text-[17px] text-slate-900">{BACA[n].split(' atau ')[0]}</b>atau {BACA[n].split(' atau ')[1]}</>;

const AdilPanel: React.FC = () => {
  const s = useAdil((v) => v);
  const sama = s.fase === 'cek' && sama1(s);
  return (
    <>
      <Simbol n={sama ? 2 : null} say={sama ? `${besar(BACA[2])}.` : kalimat1(s).suara}>{sama ? nama(2) : s.fase === 'cek' ? 'Belum ada, karena potongannya belum sama besar.' : 'Potong dulu, lalu cek apakah sama besar.'}</Simbol>
      <Blok title="Yang terlihat">
        <Baris label="Potongan">{s.fase === 'utuh' || s.fase === 'iris' ? 'masih utuh' : '2 potong'}</Baris>
        <Baris label="Sama besar?" kuat={sama}>{s.fase === 'cek' ? (sama ? 'Ya' : 'Belum') : '…'}</Baris>
      </Blok>
      <Blok title="Ingat"><Catatan>Dua potong belum tentu setengah. Disebut <b>setengah</b> kalau kedua potongnya <b>sama besar</b>.</Catatan></Blok>
    </>
  );
};
const UtuhPanel: React.FC = () => {
  const s = useUtuh((v) => v);
  const n = s.bagi === 1 || memotong2(s) ? null : s.bagi;
  const cara = (m: Bagi) => (m === 2 ? SEMUA_ARAH.length : SEMUA_ARAH.reduce((a, r) => a + caraEmpat(s.benda, r).length, 0));
  const sudah = (m: Bagi) => s.coba.filter((k) => k.startsWith(`${s.benda}:${m}:`)).length;
  return (
    <>
      <Simbol n={n} say={kalimat2(s).suara}>{n ? <>{nama(n)}<span className="mt-1.5 block">1 bagian dari {n} bagian sama besar</span></> : 'Benda ini masih utuh.'}</Simbol>
      <Blok title="Cara yang sudah dicoba">
        <Baris label="Dibagi 2">{sudah(2)} dari {cara(2)} cara</Baris>
        <Baris label="Dibagi 4">{sudah(4)} dari {cara(4)} cara</Baris>
      </Blok>
      <Blok title="Ingat"><Catatan>Bentuk potongannya boleh berbeda. Asal sama besar, namanya tetap {n ? <b>{n === 2 ? 'setengah' : 'seperempat'}</b> : 'sama'}.</Catatan></Blok>
    </>
  );
};
const KumpulanPanel: React.FC = () => {
  const s = useKumpul((v) => v);
  const k = kalimat3(s);
  return (
    <>
      <Simbol n={k.adil ? s.piring : null} say={k.suara}>{k.adil ? <><b className="block text-[17px] text-slate-900">{k.judul}</b></> : `Isi ${ANGKA[s.piring]} piring sama banyak, ya.`}</Simbol>
      <Blok title={`${s.n} ${JENIS[s.jenis].nama}`}>
        {s.isi.map((p, i) => <Baris key={i} label={`Piring ${i + 1}`} kuat={k.adil}>{p.length}</Baris>)}
        <Baris label="Di nampan">{diNampan(s.isi, s.n).length}</Baris>
      </Blok>
    </>
  );
};
const BandingPanel: React.FC = () => {
  const s = useBanding((v) => v);
  const sudah = s.atas - (s.terbang ? 1 : 0);
  return (
    <>
      <Blok title="Bandingkan" say={kalimat4(s).suara || undefined}>
        <div className="flex min-h-[132px] items-center justify-center gap-4 text-[38px] font-bold text-[var(--mod)]">
          <Pecah n={2} />
          <span>{sudah === 0 ? <span className="text-slate-400">?</span> : sudah === 1 ? '>' : '='}</span>
          <Pecah n={4} />
          {sudah === 2 && <><span>+</span><Pecah n={4} /></>}
        </div>
      </Blok>
      <Blok title="Ingat">
        <Catatan>Angka 4 memang lebih besar daripada 2. Tetapi kalau dibagi 4, setiap potong menjadi <b>lebih kecil</b>.</Catatan>
        {sudah === 2 && <Catatan>2 potong seperempat menutup setengah dengan pas.</Catatan>}
      </Blok>
    </>
  );
};
export const Panel: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return (
    <>
      {m === 'adil' ? <AdilPanel /> : m === 'utuh' ? <UtuhPanel /> : m === 'kumpulan' ? <KumpulanPanel /> : <BandingPanel />}
      <div className="border-t border-slate-200 pt-2"><Btn className="w-full bg-slate-100" onClick={() => void simpanKartu()}><ImageDown className={ic} />Simpan Kartu Eksplorasi</Btn></div>
    </>
  );
};

const gambar = (id: string) => `${import.meta.env.BASE_URL}assets/benda/${id}.webp`;
const PilihBenda: React.FC<{ value: BendaId; onChange: (b: BendaId) => void }> = ({ value, onChange }) => <Pilihan label="Benda" value={value} options={SEMUA_BENDA.map((id) => ({ id, label: BENDA[id].nama, gambar: gambar(id) }))} onChange={onChange} />;
const AdilDock: React.FC = () => {
  const s = useAdil((v) => v);
  const m = lebar(s.benda) / 2 - 0.45;
  const utuh = s.fase === 'utuh';
  return (
    <>
      <PilihBenda value={s.benda} onChange={pilih1} />
      {(utuh || s.fase === 'iris') && (
        <div className={`flex items-center ${utuh ? '' : 'pointer-events-none opacity-40'}`}>
          <Btn title="Geser pisau ke kiri" className="!px-0" onClick={() => langkah1(-1)}><ArrowLeft className={ic} /></Btn>
          <span className="relative w-[190px] max-[1100px]:w-[130px]">
            <span className="absolute bottom-0.5 left-1/2 -ml-0.5 h-1.5 w-1 rounded bg-slate-400" />
            <input type="range" className="geser" aria-label="Letak pisau" min={-m} max={m} step={0.05} value={s.c} onChange={(e) => geser1(+e.target.value)} />
          </span>
          <Btn title="Geser pisau ke kanan" className="!px-0" onClick={() => langkah1(1)}><ArrowRight className={ic} /></Btn>
        </div>
      )}
      {utuh || s.fase === 'iris' ? (
        <Btn primary disabled={!utuh} onClick={potong1}><Scissors className={ic} />Potong!</Btn>
      ) : (
        <>
          <Btn className={s.fase === 'cek' ? 'bg-slate-100' : ''} disabled={s.fase === 'tumpuk'} onClick={satukan1}><Combine className={ic} />Satukan Kembali</Btn>
          {s.fase !== 'cek' && <Btn primary glow disabled={s.fase === 'tumpuk'} onClick={cek1}><Check className={ic} />Cek Sama Besar</Btn>}
        </>
      )}
    </>
  );
};
/** Little picture of the cut lines. */
const Garis: React.FC<{ d: string }> = ({ d }) => <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="4" /><path d={d} strokeDasharray="3 3" /></svg>;
const GARIS: Record<Arah, string> = { tegak: 'M12 4v16', mendatar: 'M4 12h16', miring: 'M5 19L19 5' };
const UtuhDock: React.FC = () => {
  const s = useUtuh((v) => v);
  const sibuk = memotong2(s);
  const cara = caraEmpat(s.benda, s.arah);
  return (
    <div className={`flex items-center gap-1 ${sibuk ? 'pointer-events-none' : ''}`}>
      <PilihBenda value={s.benda} onChange={pilihBenda2} />
      <Segment value={s.arah} options={SEMUA_ARAH.map((id) => ({ id, title: ARAH[id], label: <><Garis d={GARIS[id]} /><span className="max-[1100px]:hidden">{ARAH[id]}</span></> }))} onChange={arah2} />
      {s.bagi > 1 && cara.length > 1 && <Segment value={s.cara} options={cara.map((id) => ({ id, title: `Empat bagian: ${CARA[id]}`, label: <Garis d={id === 'silang' ? 'M12 4v16M4 12h16' : s.arah === 'tegak' ? 'M7.500 4v16M12 4v16M16.500 4v16' : 'M4 7.500h16M4 12h16M4 16.500h16'} /> }))} onChange={cara2} />}
      {s.bagi > 1 && <Btn title="Satukan Kembali" disabled={sibuk} onClick={satukan2}><Combine className={ic} /><span className="max-[1300px]:hidden">Satukan</span></Btn>}
      {s.bagi < 4 && <Btn primary disabled={sibuk} onClick={potong2}><Scissors className={ic} />{s.bagi === 1 ? 'Potong jadi 2' : 'Potong lagi jadi 4'}</Btn>}
    </div>
  );
};
const KumpulanDock: React.FC = () => {
  const s = useKumpul((v) => v);
  return (
    <>
      <Pilihan label="Benda" value={s.jenis} options={(Object.keys(JENIS) as JenisId[]).map((id) => ({ id, label: JENIS[id].label, gambar: gambar(id) }))} onChange={(jenis) => atur3({ jenis })} />
      <Pilihan label="Banyaknya" value={String(s.n)} options={JUMLAH.map((n) => ({ id: String(n), label: String(n) }))} onChange={(n) => atur3({ n: +n })} />
      <Segment value={s.piring} options={[{ id: 2 as Bagi, label: '2 Piring' }, { id: 4 as Bagi, label: '4 Piring' }]} onChange={(piring) => atur3({ piring })} />
      <Btn primary onClick={bagikan3}>{s.otomatis ? <Square className={ic} /> : <Hand className={ic} />}{s.otomatis ? 'Berhenti' : 'Bagikan satu-satu'}</Btn>
    </>
  );
};
const BandingDock: React.FC = () => {
  const s = useBanding((v) => v);
  return (
    <>
      <PilihBenda value={s.benda} onChange={pilih4} />
      {s.atas > 0 && <Btn disabled={s.terbang} onClick={kembali4}><Combine className={ic} />Pisahkan Kembali</Btn>}
      {s.atas < 2 && <Btn primary glow={!s.terbang} disabled={s.terbang} onClick={tumpuk4}>{s.atas === 0 ? <Layers className={ic} /> : <Plus className={ic} />}{s.atas === 0 ? 'Tumpuk Bandingkan 3D!' : 'Tambah 1 Potong ¼ Lagi'}</Btn>}
    </>
  );
};
export const Dock: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return m === 'adil' ? <AdilDock /> : m === 'utuh' ? <UtuhDock /> : m === 'kumpulan' ? <KumpulanDock /> : <BandingDock />;
};
