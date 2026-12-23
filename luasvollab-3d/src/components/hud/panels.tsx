import React, { useEffect, useState } from 'react';
import { Droplets, Eraser, Layers, PaintBucket, Plus, Undo2 } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Langkah, Pilihan, Segment } from './ui';
import { useUi } from '../../store/uiStore';
import * as A from '../../math/luas';
import * as V from '../../math/volume';
import * as L from '../../store/labStore';

/* The notebook: estimate first, then what was measured. The dock: what to measure, with what, and the actions. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />;
const ada = (n: number | undefined, satuan: string) => (n === undefined ? <span className="font-normal text-slate-400">belum diukur</span> : `${A.tulis(n)} ${satuan}`);

/* ------------------------------------------------------------ estimate */
const Perkiraan: React.FC = () => {
  const { k, nilai } = L.useKonteks();
  const [geser, setGeser] = useState<number | null>(null);
  useEffect(() => setGeser(null), [k?.key]);
  if (!k || k.kini + (k.tuntas ? 1 : 0) === 0 && k.satuan === 'mL')
    return k ? (
      <Blok title="Perkiraanku">
        <Catatan>Tuang satu wadah dulu, lalu perkirakan banyak airnya.</Catatan>
      </Blok>
    ) : null;
  const v = geser ?? nilai;
  const catat = () => geser !== null && L.setKira(k.key, geser);
  // readings of the measuring glass are estimated after pouring; everything else before measuring
  const terkunci = k.tuntas && (nilai !== undefined || k.satuan !== 'mL');
  const teks = nilai === undefined ? '' : A.banding(nilai, k.kini, k.satuan);
  return (
    <Blok title="Perkiraanku" say={terkunci && teks ? teks : k.tanya}>
      {terkunci ? (
        <Catatan>{teks || 'Sudah terukur. Reset meja untuk mencoba memperkirakannya dulu.'}</Catatan>
      ) : (
        <>
          <p className="text-[15px] leading-snug text-slate-700">{k.tanya}</p>
          <div className="flex items-center gap-3">
            <input type="range" className="geser min-w-0 flex-1" aria-label={k.tanya} min={0} max={k.max} step={k.step} value={v ?? Math.round(k.max / 2 / k.step) * k.step} onChange={(e) => setGeser(Number(e.target.value))} onPointerUp={catat} onKeyUp={catat} onBlur={catat} />
            <span className="w-[74px] shrink-0 text-right leading-none">
              <span className="block text-[26px] font-bold tabular-nums text-[var(--mod)]">{v === undefined ? '?' : A.tulis(v)}</span>
              <span className="text-[13px] text-slate-500">{k.satuan}</span>
            </span>
          </div>
        </>
      )}
    </Blok>
  );
};

/* ------------------------------------------------------------ results */
const UbinUkur: React.FC = () => {
  const s = L.ubin.use((x) => x);
  const cat = s.catatan[s.perm] ?? {};
  return (
    <>
      <Blok title={`Luas ${A.PERMUKAAN[s.perm].nama}`}>
        {A.UBIN_M1.map((u) => (
          <Baris key={u} label={A.UBIN[u].nama}>{ada(cat[u], A.UBIN[u].satuan)}</Baris>
        ))}
      </Blok>
      {cat.origami && cat.segitiga ? (
        <Blok title="Yang kutemukan"><Catatan>2 ubin segitiga menutup tempat yang sama dengan 1 kertas origami.</Catatan></Blok>
      ) : (
        <Blok title="Coba ini"><Catatan>Ukur lagi dengan satuan lain. Apakah hasilnya sama?</Catatan></Blok>
      )}
    </>
  );
};
const UbinBanding: React.FC = () => {
  const s = L.ubin.use((x) => x);
  const n = s.dua.map((u) => L.perluUbin(s.perm, u));
  const tuntas = s.isiDua[0] === n[0] && s.isiDua[1] === n[1];
  const teks = `Permukaannya sama, bilangannya berbeda: ${n[0]} dan ${n[1]}. Supaya semua orang mendapat hasil yang sama, kita memakai satuan baku seperti cm².`;
  return tuntas ? (
    <Blok title="Yang kutemukan" say={teks}><Catatan>{teks}</Catatan></Blok>
  ) : (
    <Blok title="Pikirkan dulu"><Catatan>Dua permukaan ini sama besar. Satuan mana yang butuh lebih banyak?</Catatan></Blok>
  );
};
const PetakDatar: React.FC = () => {
  const { cells } = L.petak.use((x) => x);
  const kel = A.keliling(cells);
  const nama = A.namaBangun(cells);
  const q = cells.length ? A.kotak(cells) : null;
  const persegi = q && q.w * q.h === cells.length;
  if (!q) return <Blok title="Gambar bangunmu"><Catatan>Geser jari di kertas berpetak, atau pilih contoh di bawah.</Catatan></Blok>;
  return (
    <>
      <Blok title={nama} say={`${nama}. Luasnya ${cells.length} cm². Kelilingnya ${kel} sentimeter.`}>
        <Baris label="Luas (isi di dalam)" warna="#5b9bdb">{cells.length} cm²</Baris>
        <Baris label="Keliling (garis tepi)" warna="#d9483b">{kel} cm</Baris>
      </Blok>
      <Blok title={persegi ? 'Cara cepat' : 'Coba ini'}>
        <Catatan>{persegi ? `${q.h} baris, tiap baris ${q.w} petak: ${q.w} × ${q.h} = ${cells.length} cm².` : 'Buat bangun lain dengan luas yang sama. Apakah kelilingnya juga sama?'}</Catatan>
      </Blok>
    </>
  );
};
const PetakAlam: React.FC = () => {
  const s = L.petak.use((x) => x);
  const h = A.hitungPetak(A.ALAM[s.alam], s.warna);
  return (
    <Blok title="Hitung petaknya" say={`${h.penuh} petak penuh, ditambah ${h.setengah} setengah petak, kira-kira ${A.tulis(h.luas)} cm²`}>
      <Baris label="Petak penuh" warna="#5cb377">{h.penuh}</Baris>
      <Baris label="Setengah petak" warna="#f2c744">{h.setengah}</Baris>
      <Baris label="Luas kira-kira" kuat>{A.tulis(h.luas)} cm²</Baris>
      <Catatan>2 setengah petak = 1 cm². Petak yang isinya sedikit sekali tidak dihitung.</Catatan>
    </Blok>
  );
};
const PetakBesar: React.FC = () => {
  const s = L.petak.use((x) => x);
  const b = A.BESAR[s.besar];
  const penuh = s.isiBesar.length === b.k * b.b;
  return (
    <>
      <Blok title="Hasil ukur">
        <Baris label="Sudah ditutup" kuat>{s.isiBesar.length} m²</Baris>
        {penuh && <Catatan>{b.k} × {b.b} = {b.k * b.b} m²</Catatan>}
      </Blok>
      <Blok title="Tahukah kamu?"><Catatan>1 m² adalah persegi bersisi 1 meter, sama dengan 10.000 cm². Satuan ini cocok untuk tempat yang luas.</Catatan></Blok>
    </>
  );
};
const TuangAir: React.FC = () => {
  const s = L.tuang.use((x) => x);
  const cat = s.catatan[s.target] ?? {};
  const banyak = V.TAKARS.filter((k) => cat[k] !== undefined).length;
  return (
    <>
      <Blok title={`Isi ${V.TARGET[s.target].nama}`}>
        {V.TAKARS.map((k) => (
          <Baris key={k} label={V.TAKAR[k].nama}>{ada(cat[k], V.TAKAR[k].pendek)}</Baris>
        ))}
      </Blok>
      <Blok title={banyak > 1 ? 'Yang kutemukan' : 'Coba ini'}>
        <Catatan>{banyak > 1 ? 'Makin kecil takarannya, makin banyak kali menuangnya.' : 'Isi lagi dengan takaran lain. Mana yang butuh lebih banyak tuangan?'}</Catatan>
      </Blok>
    </>
  );
};
const TuangKubus: React.FC = () => {
  const s = L.tuang.use((x) => x);
  const { p, l, t } = s.kotak;
  const { penuh, sisa } = V.lapis(s.kotak, s.kubus);
  const n = V.isiKotak(s.kotak);
  return (
    <>
      <Blok title="Ukuran kotak">
        {([['p', 'Panjang'], ['l', 'Lebar'], ['t', 'Tinggi']] as const).map(([k, nama]) => (
          <Langkah key={k} label={nama} value={s.kotak[k]} min={V.BATAS[k][0]} max={V.BATAS[k][1]} onUbah={(d) => L.ubahKotak(k, d)} />
        ))}
      </Blok>
      <Blok title="Isi kotak">
        <Baris label="Lapis penuh">{penuh}{sisa ? ` + ${sisa} kubus` : ''}</Baris>
        <Baris label="Volume" kuat>{s.kubus} kubus</Baris>
        {s.kubus === n && <Catatan>{p} × {l} × {t} = {n} kubus satuan</Catatan>}
      </Blok>
    </>
  );
};
const UkurGelas: React.FC = () => {
  const s = L.ukur.use((x) => x);
  const estimasi = useUi((x) => x.estimasi);
  const { k, nilai } = L.useKonteks();
  const t = s.tuangan.slice(0, s.tiba);
  const ml = L.mlDari(t);
  const rahasia = estimasi && nilai === undefined && !!k?.tuntas;
  if (!t.length) return <Blok title="Coba ini"><Catatan>Tuang air sampai garis 1.000 mL. Berapa kotak susu yang dibutuhkan?</Catatan></Blok>;
  return (
    <Blok title="Hasil bacaan" say={rahasia ? 'Baca dulu skalanya' : `${ml} mL${ml === V.LITER ? ', sama dengan 1 L' : ''}`}>
      {rahasia ? (
        <Catatan>Baca skalanya dan geser perkiraanmu dulu.</Catatan>
      ) : (
        <>
          <Baris label="Volume air" kuat>{A.tulis(ml)} mL</Baris>
          {t.length > 1 && <Catatan>{t.map((x) => A.tulis(V.SUMBER[x].ml)).join(' + ')} = {A.tulis(ml)} mL</Catatan>}
          <Catatan>{ml === V.LITER ? '1.000 mL = 1 L' : `Kurang ${A.tulis(V.LITER - ml)} mL lagi untuk 1 L.`}</Catatan>
        </>
      )}
    </Blok>
  );
};
const UkurBentuk: React.FC = () => {
  const s = L.ukur.use((x) => x);
  const teks = 'Tinggi airnya berubah, volumenya tetap 500 mL. Tidak ada air yang ditambah atau dikurangi.';
  return (
    <>
      <Blok title="Tinggi air">
        {V.BENTUKS.map((b) => (
          <Baris key={b} label={V.BENTUK[b].nama}>{s.pernah.includes(b) ? `${V.BENTUK[b].cm} cm` : <span className="font-normal text-slate-400">?</span>}</Baris>
        ))}
        <Baris label="Volume air" kuat>500 mL</Baris>
      </Blok>
      {s.pernah.length > 1 ? (
        <Blok title="Yang kutemukan" say={teks}><Catatan>{teks}</Catatan></Blok>
      ) : (
        <Blok title="Pikirkan dulu"><Catatan>Kalau airnya dipindah ke mangkuk lebar, apakah banyaknya berubah?</Catatan></Blok>
      )}
    </>
  );
};
const PANEL: Record<string, React.FC> = { 'ubin-ukur': UbinUkur, 'ubin-banding': UbinBanding, 'petak-datar': PetakDatar, 'petak-alam': PetakAlam, 'petak-besar': PetakBesar, 'tuang-takar': TuangAir, 'tuang-kubus': TuangKubus, 'ukur-gelas': UkurGelas, 'ukur-bentuk': UkurBentuk };
export const Panel: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  const estimasi = useUi((s) => s.estimasi);
  const P = PANEL[`${m}-${sub}`];
  return (
    <>
      {estimasi && <Perkiraan />}
      <P />
    </>
  );
};

/* ------------------------------------------------------------ dock */
const pilih = <T extends string>(o: Record<T, { nama: string }>, ket?: (id: T) => string) => (Object.keys(o) as T[]).map((id) => ({ id, label: o[id].nama, ket: ket?.(id) }));
const Permukaan: React.FC = () => <Pilihan label="Benda" value={L.ubin.use((s) => s.perm)} options={pilih(A.PERMUKAAN)} onChange={L.setPermukaan} />;
const satuanM1 = A.UBIN_M1.map((id) => ({ id, label: A.UBIN[id].nama }));
const Sorot: React.FC = () => (
  <Segment
    value={L.petak.use((s) => s.sorot)}
    onChange={L.setSorot}
    options={[
      { id: 'luas', label: <><span className="h-3.5 w-3.5 rounded-[3px] bg-[#5b9bdb]" />Luas</> },
      { id: 'keliling', label: <><span className="h-3.5 w-3.5 rounded-[3px] border-[3px] border-[#d9483b]" />Keliling</> },
    ]}
  />
);
const DOCK: Record<string, React.FC> = {
  'ubin-ukur': () => {
    const s = L.ubin.use((x) => x);
    const penuh = s.isi.length === L.perluUbin(s.perm, s.unit);
    return (
      <>
        <Permukaan />
        <Pilihan label="Satuan" value={s.unit} options={satuanM1} onChange={L.setUnit} />
        <Batas />
        <Btn disabled={penuh} onClick={L.satuUbin}><Plus className={ic} />1</Btn>
        <Btn primary disabled={penuh} onClick={L.tutupSemua}>Tutup Semua</Btn>
      </>
    );
  },
  'ubin-banding': () => {
    const s = L.ubin.use((x) => x);
    const penuh = s.dua.every((u, i) => s.isiDua[i] === L.perluUbin(s.perm, u));
    return (
      <>
        <Permukaan />
        <Pilihan label="Satuan kiri" value={s.dua[0]} options={satuanM1} onChange={(u) => L.setDua(0, u)} />
        <Pilihan label="Satuan kanan" value={s.dua[1]} options={satuanM1} onChange={(u) => L.setDua(1, u)} />
        <Batas />
        <Btn primary disabled={penuh} onClick={L.tutupDua}>Tutup Keduanya</Btn>
      </>
    );
  },
  'petak-datar': () => {
    const { cells } = L.petak.use((x) => x);
    const kini = (Object.keys(A.CONTOH) as A.ContohId[]).find((c) => A.CONTOH[c].sel === cells);
    return (
      <>
        <Pilihan<A.ContohId | 'sendiri'> label="Contoh" value={kini ?? 'sendiri'} options={[...(kini ? [] : [{ id: 'sendiri' as const, label: 'Gambarku' }]), ...pilih(A.CONTOH)]} onChange={(c) => c !== 'sendiri' && L.setContoh(c)} />
        <Btn title="Hapus gambar" disabled={!cells.length} onClick={L.hapusGambar}><Eraser className={ic} />Hapus</Btn>
        <Batas />
        <Sorot />
      </>
    );
  },
  'petak-alam': () => {
    const s = L.petak.use((x) => x);
    const opsi = (Object.keys(A.ALAM_NAMA) as A.AlamId[]).map((id) => ({ id, label: A.ALAM_NAMA[id] }));
    return (
      <>
        <Pilihan label="Benda" value={s.alam} options={opsi} onChange={L.setAlam} />
        <Batas />
        <Sorot />
        <Batas />
        <Btn primary disabled={s.sorot !== 'luas' || s.warna.length === A.petakAlam(A.ALAM[s.alam]).length} onClick={L.warnaiSemua}><PaintBucket className={ic} />Warnai Semua</Btn>
      </>
    );
  },
  'petak-besar': () => {
    const s = L.petak.use((x) => x);
    const b = A.BESAR[s.besar];
    const penuh = s.isiBesar.length === b.k * b.b;
    return (
      <>
        <Pilihan label="Tempat" value={s.besar} options={pilih(A.BESAR)} onChange={L.setBesar} />
        <Batas />
        <Btn disabled={penuh} onClick={L.satuBaris}><Plus className={ic} />1 Baris</Btn>
        <Btn primary disabled={penuh} onClick={L.tutupBesar}>Tutup Semua</Btn>
      </>
    );
  },
  'tuang-takar': () => {
    const s = L.tuang.use((x) => x);
    const penuh = s.n >= V.perluTakar(s.target, s.takar);
    return (
      <>
        <Pilihan label="Wadah" value={s.target} options={pilih(V.TARGET)} onChange={L.setTarget} />
        <Pilihan label="Takaran" value={s.takar} options={pilih(V.TAKAR)} onChange={L.setTakar} />
        <Batas />
        <Btn disabled={penuh} onClick={() => L.tuangLagi(true)}>Isi Penuh</Btn>
        <Btn primary disabled={penuh} onClick={() => L.tuangLagi()}><Droplets className={ic} />Tuang +1</Btn>
      </>
    );
  },
  'tuang-kubus': () => {
    const s = L.tuang.use((x) => x);
    const penuh = s.kubus >= V.isiKotak(s.kotak);
    const kini = (Object.keys(V.KOTAK) as Array<keyof typeof V.KOTAK>).find((k) => (['p', 'l', 't'] as const).every((q) => V.KOTAK[k][q] === s.kotak[q]));
    return (
      <>
        <Pilihan<keyof typeof V.KOTAK | 'sendiri'> label="Kotak" value={kini ?? 'sendiri'} options={[...(kini ? [] : [{ id: 'sendiri' as const, label: 'Ukuranku' }]), ...pilih(V.KOTAK, (k) => `${V.KOTAK[k].p} × ${V.KOTAK[k].l} × ${V.KOTAK[k].t}`)]} onChange={(k) => k !== 'sendiri' && L.setKotak(V.KOTAK[k])} />
        <Batas />
        <Btn title="Ambil 1 kubus" disabled={!s.kubus} onClick={L.ambilKubus}><Undo2 className={ic} /></Btn>
        <Btn disabled={penuh} onClick={() => L.tambahKubus()}><Plus className={ic} />1 Kubus</Btn>
        <Btn primary disabled={penuh} onClick={L.tambahLapis}><Layers className={ic} />Tambah 1 Lapis</Btn>
        <Btn disabled={penuh} onClick={L.isiKubus}>Isi Penuh</Btn>
      </>
    );
  },
  'ukur-gelas': () => {
    const s = L.ukur.use((x) => x);
    const sisa = V.LITER - L.mlDari(s.tuangan);
    return (
      <>
        {V.SUMBERS.map((id) => (
          <Btn key={id} title={`Tuang ${V.SUMBER[id].nama}`} disabled={V.SUMBER[id].ml > sisa} onClick={() => L.tuangSumber(id)}>
            <span className="text-left leading-tight">
              <span className="block text-[11.5px] font-semibold text-slate-500">{V.SUMBER[id].nama}</span>+ {V.SUMBER[id].ml === 1000 ? '1 L' : `${V.SUMBER[id].ml} mL`}
            </span>
          </Btn>
        ))}
        <Batas />
        <Btn disabled={!s.tuangan.length} onClick={L.kosongkan}><Eraser className={ic} />Kosongkan</Btn>
        <Btn primary disabled={!!s.tuangan.length} onClick={() => L.satuLiter('susu')}>4 Kotak Susu</Btn>
      </>
    );
  },
  'ukur-bentuk': () => {
    const s = L.ukur.use((x) => x);
    return (
      <>
        <Pilihan label="Air ada di" value={s.di} options={pilih(V.BENTUK)} onChange={L.pindah} />
        <Batas />
        <Btn primary disabled={!!s.ke} onClick={L.pindahBerikut}><Droplets className={ic} />Tukar Wadah</Btn>
      </>
    );
  },
};
export const Dock: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const D = DOCK[`${m}-${useUi((s) => s.sub[m])}`];
  return <D />;
};
