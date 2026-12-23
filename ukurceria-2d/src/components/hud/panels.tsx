import React from 'react';
import { AlignStartVertical, ArrowDownWideNarrow, ArrowUpNarrowWide, Check, Download, Plus, RotateCcw, Ruler, Shuffle, TrendingUp, Undo2, FoldHorizontal } from 'lucide-react';
import { Blok, Btn, Segment } from './ui';
import { BarangImg, SatuanImg } from '../kit/barang';
import { BANDING, BENDA, SATUAN, SATUANS, TARGET, cmp, kalimat, kata, urut, type BendaId, type SatuanId, type Urutan } from '../../math/ukur';
import * as L from '../../store/labStore';
import type { ModuleId } from '../../store/uiStore';
import { simpanKartu } from '../scenes/kartu';

/* The notebook holds only what is NOT already on the worksheet; the dock holds
   the things to pick from and one main action. */

const ic = 'h-[22px] w-[22px] shrink-0';

const Pilih: React.FC<{ name: string; on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ name, on, onClick, disabled, children }) => (
  <button type="button" title={name} aria-label={name} aria-pressed={on} disabled={disabled} onClick={onClick} className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[10px] transition disabled:opacity-40 ${on ? 'bg-[var(--mod-tint)] ring-2 ring-inset ring-[var(--mod)]' : 'hover:bg-slate-100'}`}>
    {children}
  </button>
);
const Rak: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <div className="lab-scroll flex min-w-0 gap-0.5 overflow-x-auto">{children}</div>
    <span className="mx-1.5 h-9 w-px shrink-0 bg-slate-200" />
  </>
);

/* ------------------------------------------------------------ notebook */
const BandingPanel: React.FC = () => {
  const s = L.banding.use((x) => x);
  const arah = L.arahStore.use((x) => x.arah);
  const rapi = L.sejajar(s);
  const c = cmp(s.a, s.b);
  return (
    <>
      <Blok title="Kata pembanding" say={rapi ? kalimat(s.a, s.b, arah) : 'Sejajarkan dulu ke garis awal'}>
        <ul className="space-y-1">
          {([1, -1, 0] as const).map((r) => {
            const on = rapi && c === r;
            return (
              <li key={r} className={`flex h-14 items-center rounded-[8px] px-3 text-[17px] font-bold ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-400'}`}>
                {kata(r, arah)}
                {on && <Check className="ml-auto h-5 w-5" />}
              </li>
            );
          })}
        </ul>
      </Blok>
      <Blok title="Kalau dibalik" say={rapi ? kalimat(s.b, s.a, arah) : 'Sejajarkan dulu ke garis awal'}>
        <p className="pb-2 text-[17px] leading-snug text-slate-700">{rapi ? kalimat(s.b, s.a, arah) : 'Sejajarkan dulu, baru kita bisa membandingkan.'}</p>
      </Blok>
    </>
  );
};

const UrutkanPanel: React.FC = () => {
  const s = L.urutkan.use((x) => x);
  const arah = L.arahStore.use((x) => x.arah);
  const label = (d: Urutan) => L.ujung(d, arah).map((t) => t[0].toUpperCase() + t.slice(1)).join(' → ');
  return (
    <>
      <Blok title="Arah urutan">
        <Segment<Urutan>
          stack
          value={s.dir}
          onChange={L.setDir}
          options={[
            { id: 'naik', label: <><ArrowUpNarrowWide className={ic} />{label('naik')}</> },
            { id: 'turun', label: <><ArrowDownWideNarrow className={ic} />{label('turun')}</> },
          ]}
        />
      </Blok>
      <Blok title="Banyak benda">
        <Segment<3 | 4 | 5> value={s.k} onChange={(k) => L.bendaBaru(k)} options={[3, 4, 5].map((k) => ({ id: k as 3 | 4 | 5, label: k }))} />
      </Blok>
      <Blok title="Yang terlihat">
        <p className="pb-2 text-[17px] leading-snug text-slate-700">
          {!s.tangga ? 'Seret bendanya, atau ketuk dua benda untuk bertukar tempat.' : urut(s.items, s.dir) ? `Tangganya rapi, ${s.dir === 'naik' ? 'makin naik' : 'makin turun'}.` : 'Ada anak tangga yang berbalik arah. Coba tukar bendanya.'}
        </p>
      </Blok>
    </>
  );
};

const PilihTarget: React.FC<{ value: BendaId }> = ({ value }) => (
  <Blok title="Benda yang diukur">
    <div className="grid grid-cols-4 justify-items-center gap-y-0.5 pb-1">
      {TARGET.map((b) => (
        <Pilih key={b} name={BENDA[b].name} on={b === value} onClick={() => L.setTarget(b)}>
          <BarangImg id={b} />
        </Pilih>
      ))}
    </div>
  </Blok>
);
const Simpan: React.FC<{ disabled: boolean }> = ({ disabled }) => (
  <div className="border-t border-slate-200 pt-1">
    <Btn title="Simpan Kartu Ukurku (PNG)" className="w-full" disabled={disabled} onClick={() => void simpanKartu()}>
      <Download className={ic} />
      Simpan Kartu Ukurku
    </Btn>
  </div>
);

const UkurPanel: React.FC = () => {
  const s = L.ukurS.use((x) => x);
  return (
    <>
      <PilihTarget value={s.benda} />
      <Blok title="Cara mengukur" say="Mulai dari garis awal. Rapatkan ujungnya. Hitung satuannya.">
        <ol className="space-y-1 pb-2">
          {['Mulai dari Garis Awal', 'Rapatkan ujungnya', 'Hitung satuannya'].map((t, i) => (
            <li key={t} className="flex min-h-10 items-center gap-3 text-[17px] font-semibold text-slate-700">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--mod-tint)] text-[16px] font-bold text-[var(--mod)]">{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
      </Blok>
      <Simpan disabled={!L.selesai(s)} />
    </>
  );
};

const TebakPanel: React.FC = () => {
  const s = L.tebak.use((x) => x);
  return (
    <>
      <PilihTarget value={s.benda} />
      {s.tab === 'tebak' && (
        <Blok title="Geser tebakanmu">
          <input type="range" min={1} max={L.TEBAK_MAX} step={1} value={s.tebakan} disabled={s.jalan} aria-label="Tebakan" onChange={(e) => L.setTebakan(+e.target.value)} className="geser" />
          <div className="flex justify-between px-3 pb-2 text-[15px] font-bold tabular-nums text-slate-500">
            <span>1</span>
            <span>{L.TEBAK_MAX}</span>
          </div>
        </Blok>
      )}
      {s.tab === 'beda' && (
        <Blok title="Pilih 2 satuan">
          <p className="pb-2 text-[17px] leading-snug text-slate-700">Ketuk satuan lain di bawah untuk menggantinya.</p>
        </Blok>
      )}
      <Simpan disabled={!L.terukur(s)} />
    </>
  );
};

export const Panel: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'banding' ? <BandingPanel /> : id === 'urutkan' ? <UrutkanPanel /> : id === 'ukur' ? <UkurPanel /> : <TebakPanel />);

/* ---------------------------------------------------------------- dock */
const BandingDock: React.FC = () => {
  const s = L.banding.use((x) => x);
  const rapi = L.sejajar(s);
  return (
    <>
      <Rak>
        {BANDING.map((b) => (
          <Pilih key={b} name={BENDA[b].name} on={b === s.a || b === s.b} onClick={() => L.pilihBanding(b)}>
            <BarangImg id={b} />
          </Pilih>
        ))}
      </Rak>
      {rapi ? (
        <Btn primary className="shrink-0" onClick={L.acakPosisi}>
          <Shuffle className={ic} />
          Acak Posisi
        </Btn>
      ) : (
        <Btn primary glow className="shrink-0" onClick={L.sejajarkan}>
          <AlignStartVertical className={ic} />
          Sejajarkan!
        </Btn>
      )}
    </>
  );
};

const UrutkanDock: React.FC = () => {
  const tangga = L.urutkan.use((x) => x.tangga);
  return (
    <>
      <Btn onClick={() => L.bendaBaru()}>
        <Shuffle className={ic} />
        Benda Baru
      </Btn>
      <Btn primary glow={!tangga} onClick={L.cekTangga}>
        <TrendingUp className={ic} />
        {tangga ? 'Tutup Tangga' : 'Cek Tangga'}
      </Btn>
    </>
  );
};

const RakSatuan: React.FC<{ on: SatuanId[]; onPick: (id: SatuanId) => void }> = ({ on, onPick }) => (
  <Rak>
    {SATUANS.map((id) => (
      <Pilih key={id} name={SATUAN[id].name} on={on.includes(id)} onClick={() => onPick(id)}>
        <SatuanImg id={id} />
      </Pilih>
    ))}
  </Rak>
);

const UkurDock: React.FC = () => {
  const s = L.ukurS.use((x) => x);
  const soal = L.masalah(s).length > 0;
  return (
    <>
      <RakSatuan on={[s.satuan]} onPick={L.setSatuan} />
      <Btn title="Angkat satu satuan" disabled={!s.xs.length} onClick={() => L.angkat()}>
        <Undo2 className={ic} />
      </Btn>
      {soal ? (
        <Btn primary glow onClick={L.rapatkan}>
          <FoldHorizontal className={ic} />
          Rapatkan!
        </Btn>
      ) : (
        <Btn primary glow={!s.xs.length} disabled={L.selesai(s)} onClick={() => L.tambah()}>
          <Plus className={ic} />
          Tambah Satuan
        </Btn>
      )}
    </>
  );
};

const TebakDock: React.FC = () => {
  const s = L.tebak.use((x) => x);
  const done = L.terukur(s);
  return (
    <>
      <RakSatuan on={s.tab === 'tebak' ? [s.satuan] : s.dua} onPick={L.pilihSatuanTebak} />
      <Btn primary glow={!done && !s.jalan} onClick={L.ayoUkur}>
        {done || s.jalan ? <RotateCcw className={ic} /> : <Ruler className={ic} />}
        {done || s.jalan ? 'Ulangi' : 'Ayo Ukur!'}
      </Btn>
    </>
  );
};

export const Dock: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'banding' ? <BandingDock /> : id === 'urutkan' ? <UrutkanDock /> : id === 'ukur' ? <UkurDock /> : <TebakDock />);
