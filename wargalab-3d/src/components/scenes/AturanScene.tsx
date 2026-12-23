import React from 'react';
import { Ruang } from '../three/Ruang';
import { Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, useJam, useLuncur } from '../three/adegan';
import { Pentas } from '../three/panggung';
import { LY, Latar } from '../three/latar';
import { aturanStore, kalimatAturan, pilihAturan, wargaStore } from '../../store/labStore';
import { ATURAN, aturanDi, type LingkunganId } from '../../math/warga';
import { Kalimat, PENUH, dekat } from './bersama';
import { AREA, DI_ATURAN, LAKON_ATURAN, TANDA, TulisanAturan } from './lakonAturan';

/* Module 2: one switch turns "kept" into "ignored" for the whole setting; a tap brings one rule near. */

const Isi: React.FC<{ di: LingkunganId }> = ({ di }) => {
  const s = aturanStore.use((x) => x);
  const jam = useJam();
  const k = useLuncur(s.abai ? 1 : 0, 1.7);
  return (
    <group position={[0, LY, 0]}>
      <Latar di={di} />
      <TulisanAturan di={di} />
      <Pentas lakon={LAKON_ATURAN[di]} jam={jam} k={k} di={di} />
      {aturanDi(di).map((a) => {
        const [w, h, d, x, z] = AREA[a];
        const [tx, ty, tz] = TANDA[a];
        return (
          <React.Fragment key={a}>
            {s.pilih !== a && <Sentuh w={w} h={h} d={d} position={[x, h / 2, z]} {...ketukan(() => pilihAturan(a))} />}
            {(!s.pilih || s.pilih === a) && <Tanda at={[tx, ty, tz]} kuat={s.pilih === a} warna={ATURAN[a].tertulis ? '#2f64a8' : '#8a5a1f'} onKetuk={() => pilihAturan(a)}>{`${ATURAN[a].nama}${s.pilih === a ? ` · ${ATURAN[a].tertulis ? 'Tertulis' : 'Tidak Tertulis'}` : ''}`}</Tanda>}
            <Kilau at={[x, 1.4, z + 0.6]} no={s.pilih === a && !s.abai ? s.no : 0} r={1.5} s={0.13} />
          </React.Fragment>
        );
      })}
    </group>
  );
};
export const AturanScene: React.FC = () => {
  const s = aturanStore.use((x) => x);
  const di = wargaStore.use((x) => x.di);
  const x = s.pilih ? DI_ATURAN[s.pilih][0] : null;
  return <Ruang bingkai={x === null ? PENUH : dekat(x)}><Hidupkan /><Isi key={di} di={di} /><Kalimat judul={kalimatAturan(s, di)} x={x} /></Ruang>;
};
