import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { G as GRAV, GAYA, LANTAI, doronganBaru, jarakKetapel, langkahDorong, langkahGeser, langkahPantul, type Gerak } from '../../math/gaya';
import { BEBAN, JATUH, gayaOtot, gesek, gesekSelesai, jatuhSampai, jatuhSelesai, jatuhan, mulai, otot, ototSelesai, paku, pakuLekat, pegas, pegasSelesai, type JatuhId } from '../../store/labStore';
import { dung, lepas, pop } from '../../math/sfx';
import { Diam, MagnetBatang, geoBola } from '../three/alat';
import { AnakKecil, Orang, jalanBaru, jalanKe, type Mau } from '../three/anak';
import { antara, dekat, halus, useLaju } from '../three/gerak';
import { Bendera, Kolam, Lantai, Penggaris, Peti, PitaUkur, acak, useKolam, usePita } from '../three/bersama';
import { Ruas, Teks, putus } from '../three/dasar';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { DOF, LOGAM, batang, bola, cincin, gradasi, kotak, lekuk, part, pipa, putar, silinder, type V3 } from '../three/model';
import { PanahGaya } from '../three/panah';
import { Ruang } from '../three/Ruang';

/* ============================================================================
 * Modul 1: five stations, one for each kind of force. In every station ONE
 * driver works out the motion of a frame and moves all parts together.
 * ========================================================================== */

const R90 = Math.PI / 2;
const LEBAR = { w: 23.4, h: 8.4, at: [0, 0.9, 0.2] as V3, iso: [0, 7.2, 14] as V3, tepat: [0, 16, 0.2] as V3 };
const CM = 0.14;
type G3 = React.RefObject<THREE.Group | null>;

/* ------------------------------------------------- 1. muscles */
const RODA_G = 0.36;
const gerobak = () => [
  part(kotak(2.5, 0.14, 1.4, 0.05), '#a82c28', { p: [0, 0.62, 0] }),
  ...[-1, 1].flatMap((k) => [part(kotak(2.5, 0.52, 0.1, 0.045), '#d9403a', { p: [0, 0.9, k * 0.67] }), part(kotak(0.1, 0.52, 1.36, 0.045), '#d9403a', { p: [k * 1.2, 0.9, 0] })]),
  // rolled rim, so that the load sits inside
  ...[-1, 1].flatMap((k) => [part(kotak(2.58, 0.08, 0.15, 0.035), '#f7f2e6', { p: [0, 1.17, k * 0.67] }), part(kotak(0.15, 0.08, 1.46, 0.035), '#f7f2e6', { p: [k * 1.2, 1.17, 0] })]),
  part(kotak(2.3, 0.05, 1.2, 0.02), '#8f2521', { p: [0, 0.71, 0] }),
  part(kotak(1.5, 0.16, 0.02, 0.008), '#f7f2e6', { p: [0, 0.9, 0.722] }),
  ...batang([1.22, 0.74, 0], [1.42, 0.74, 0], 0.05, '#5a6068'),
];
const rangka = () => [...[-0.8, 0.8].flatMap((x) => [part(kotak(0.16, 0.26, 1.1, 0.04), '#5a6068', { p: [x, 0.45, 0] }), part(silinder(0.05, 0.05, 1.56, 16), '#8b939a', { p: [x, RODA_G, 0], r: [R90, 0, 0] })])];
/** Teddy, sitting; origin where it sits. */
const beruang = () => [
  part(bola(30, 22), '#c98f58', { p: [0, 0.4, 0], s: [0.36, 0.42, 0.34] }),
  part(bola(24, 16), '#ecd3ae', { p: [0.13, 0.38, 0], s: [0.25, 0.3, 0.24] }),
  part(bola(30, 22), '#c98f58', { p: [0.02, 0.96, 0], s: [0.3, 0.29, 0.31] }),
  ...[-1, 1].flatMap((k) => [
    part(bola(18, 14), '#b57a45', { p: [0, 1.19, k * 0.22], s: 0.115 }),
    part(bola(14, 10), '#ecd3ae', { p: [0.06, 1.19, k * 0.22], s: 0.07 }),
    part(bola(12, 8), '#2b2019', { p: [0.275, 1.02, k * 0.11], s: 0.038 }),
    part(bola(18, 14), '#b57a45', { p: [0.36, 0.14, k * 0.24], s: [0.22, 0.13, 0.13] }),
    part(bola(14, 10), '#ecd3ae', { p: [0.56, 0.16, k * 0.24], s: [0.03, 0.09, 0.09] }),
    part(bola(18, 14), '#b57a45', { p: [0.16, 0.5, k * 0.33], r: [k * 0.5, 0, 0.7], s: [0.11, 0.22, 0.11] }),
  ]),
  part(bola(20, 14), '#ecd3ae', { p: [0.27, 0.89, 0], s: [0.12, 0.1, 0.13] }),
  part(bola(12, 8), '#2b2019', { p: [0.385, 0.925, 0], s: 0.04 }),
  part(cincin(0.2, 0.05, 30), '#3f78bd', { p: [0.01, 0.72, 0], r: [R90, 0, 0] }),
  ...[-1, 1].map((k) => part(bola(14, 10), '#3f78bd', { p: [0.24, 0.7, k * 0.1], r: [k * 0.3, 0, 0], s: [0.05, 0.07, 0.1] })),
];
const balok = (w: number, c: string) => () => [part(kotak(w, w, w, 0.055), c, { p: [0, w / 2, 0] }), part(kotak(w * 0.62, w * 0.62, w + 0.012, 0.02), '#fff6e4', { p: [0, w / 2, 0] }), part(kotak(w * 0.4, w * 0.4, w + 0.024, 0.02), c, { p: [0, w / 2, 0] })];
/** Handle; it turns about its foot, the grip is at (PX, PY). */
const [PX, PY] = [-0.58, 0.92];
const gagang = () => [...[-0.4, 0.4].flatMap((z) => batang([0, 0, z], [PX, PY, z], 0.05, '#5a6068')), ...batang([PX, PY, -0.52], [PX, PY, 0.52], 0.058, '#5a6068'), ...[-0.3, 0.3].flatMap((z) => batang([PX, PY, z - 0.14], [PX, PY, z + 0.14], 0.074, '#2b2f35')), ...[-0.4, 0.4].map((z) => part(silinder(0.09, 0.09, 0.12, 20), '#8b939a', { p: [0, 0, z], r: [R90, 0, 0] }))];
const rodaG = () => [
  part(new THREE.LatheGeometry([[0.62, -0.16], [0.92, -0.17], [1, -0.09], [1, 0.09], [0.92, 0.17], [0.62, 0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 48).rotateX(R90), '#2f343a'),
  part(silinder(0.66, 0.66, 0.26, 36), '#f7f2e6', { r: [R90, 0, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => part(kotak(0.52, 0.15, 0.31, 0.05), '#d9403a', { p: [Math.cos((i * Math.PI * 2) / 5) * 0.33, Math.sin((i * Math.PI * 2) / 5) * 0.33, 0], r: [0, 0, (i * Math.PI * 2) / 5] })),
  part(silinder(0.17, 0.17, 0.38, 24), '#8b939a', { r: [R90, 0, 0] }),
];

/** A thing on a spring: follows a push and swings back to rest. */
class Ayunan {
  a = 0;
  v = 0;
  constructor(private k: number, private c: number) {}
  langkah(dt: number, dorong: number) {
    for (let i = 0; i < 3; i++) {
      this.v += (dorong - this.k * this.a - this.c * this.v) * (dt / 3);
      this.a += this.v * (dt / 3);
    }
    return this.a;
  }
  get diam() {
    return Math.abs(this.a) < 0.0015 && Math.abs(this.v) < 0.01;
  }
}
const TALI = new THREE.CylinderGeometry(1, 1, 1, 10);
const TALI_N = 22;
const TALI_M = new THREE.MeshStandardMaterial({ color: '#d8b98a', roughness: 0.9 });
const TITIK = Array.from({ length: TALI_N }, () => new THREE.Vector3());
/** Rope with a fixed length: straight under tension, hanging (and lying on the floor) when loose. */
const PANJANG_TALI = 1.5;
function bentukTali(m: THREE.Mesh, a: V3, b: V3) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const turun = Math.sqrt(Math.max(0, (3 / 8) * l * (PANJANG_TALI - l)));
  TITIK.forEach((q, i) => {
    const t = i / (TALI_N - 1);
    q.set(a[0] + (b[0] - a[0]) * t, Math.max(0.125, a[1] + (b[1] - a[1]) * t - 4 * turun * t * (1 - t)), a[2] + (b[2] - a[2]) * t);
  });
  m.geometry.dispose();
  m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(TITIK), 40, 0.034, 8);
}

const X0 = -3.2;
const ANCANG = 0.42;
const SKALA = 0.27;
/** How far the child stands from the thing: at the handle, at the crate, at the end of the rope. */
const PEGANG = { gerobak: { x: -1.25 + PX, y: 0.75 + PY, z: 0.3 }, kotak: { x: -0.99, y: 1.42, z: 0.42 } } as const;
const OrangBarang: React.FC = () => {
  const { alat, arah, kuat, fase } = otot.use((s) => s);
  const tarik = arah === 'tarik';
  const muka = alat === 'gerobak' ? 1.25 : 0.95;
  const [benda, bak, gagangRef, teddy, b1, b2]: G3[] = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];
  const roda = useRef<THREE.Group[]>([]);
  const tali = useRef<THREE.Mesh>(null);
  const orang = useRef<Orang>(null as never);
  orang.current ??= new Orang(X0 + PEGANG[alat].x - 0.62);
  const debu = useKolam(34);
  const pita = usePita(X0);
  const s = useRef({ q: doronganBaru(), alat, putar: 0, vb: 0, ancang: 0, siap: false, usai: 0, hidup: 0, vo: 0, jalan: jalanBaru(), lari: false, jarak: 0, tegang: 0, sisi: 0, keliling: false, kunci: '', bak: new Ayunan(150, 9), isi: new Ayunan(120, 6.5), isi2: new Ayunan(210, 9), gagang: new Ayunan(95, 7), muncul: 1, tangan: null as V3 | null }).current;

  useLaju((dt) => {
    const { q } = s;
    const o = orang.current;
    const { massa, mu } = BEBAN[alat];
    if (s.alat !== alat) {
      // another thing is put on the floor
      Object.assign(s, { alat, muncul: 0 });
      Object.assign(q, doronganBaru());
      pop();
    }
    // ready for one thing on one side only: after a change the child first walks there
    if (s.kunci !== alat + arah) Object.assign(s, { kunci: alat + arah, siap: false });
    s.tegang = dekat(s.tegang, Math.min(1, q.F / 3), dt, 11);
    const lari = fase === 'gerak';
    if (lari && !s.lari) Object.assign(s, { ancang: 0, usai: 0 });
    if (fase !== 'selesai') s.usai = 0;
    s.lari = lari;
    const [xl, vl] = [q.x, q.v];
    const P = PEGANG[alat];
    const m: Mau = { x: o.x, nafas: 1, arah: tarik ? -1 : 1 };
    let bebas = false; // the thing rolls without the child
    const benda_x = () => X0 + q.x;
    // the two hands on the handle (or the crate's edge), far hand first
    const pegangan = (depan: boolean): [V3, V3] => {
      const [c, n] = [Math.cos(s.gagang.a), Math.sin(s.gagang.a)];
      const x = benda_x() + (depan ? muka + 0.03 : alat === 'gerobak' ? -1.25 + PX * c - PY * n : P.x);
      const y = LANTAI_ATAS + (depan ? (alat === 'gerobak' ? 1.24 : 1.42) : alat === 'gerobak' ? 0.75 + PX * n + PY * c : P.y);
      return depan ? [[x, y, P.z], [x, y, -P.z]] : [[x, y, -P.z], [x, y, P.z]];
    };
    const ujungTali = (): [V3, V3] => {
      // under tension the rope decides where the hands are
      const { tegang } = s;
      const lepas = o.x - 0.44 - Math.sin(o.condong) * 0.33;
      const x = lepas + (benda_x() + muka + (alat === 'gerobak' ? 0.16 : 0.02) + 1.36 - lepas) * tegang;
      return [[x + 0.17, 1.4, -0.07], [x, 1.36, 0.07]];
    };

    if (lari && s.siap) {
      s.ancang += dt;
      const t = s.ancang;
      if (t < ANCANG) {
        // gather strength: feet apart, knees bent, body the other way
        const u = halus(t / ANCANG);
        Object.assign(m, { kuda: u, jongkok: 0.13 * u, raut: 'kuat', tunduk: 0.08 * u });
        m.condong = tarik ? 0.16 * u : -0.13 * u;
        m.x = benda_x() + (tarik ? muka + 2.02 - 0.12 * u : P.x - 0.62 - 0.05 * u);
        m.pegang = tarik ? ujungTali() : pegangan(false);
        s.jarak = m.x - benda_x();
      } else {
        const jalan = langkahDorong(q, gayaOtot(kuat), massa, mu, dt);
        if (q.F > 0) {
          const kerja = q.F / 10;
          const macet = q.x === 0;
          const c = 0.2 + 0.045 * kuat + (macet ? 0.05 : 0);
          Object.assign(m, { kuda: 1, jongkok: 0.1 + 0.12 * kerja, raut: 'kuat', gemetar: macet || kuat > 3 ? 0.5 + kerja : 0.4 * kerja, tunduk: tarik ? 0 : 0.12 });
          m.condong = tarik ? -c : c;
          s.jarak = dekat(s.jarak, tarik ? muka + 2.12 : P.x - 0.72, dt, 5);
          m.x = benda_x() + s.jarak;
          m.pegang = tarik ? ujungTali() : pegangan(false);
          s.vo = q.v;
        } else {
          // let go: a few slowing steps while the thing rolls on
          bebas = true;
          // whoever pulls backs away in time from the thing that comes along
          const dekatnya = Math.min(1, Math.max(0, (1.9 - (o.x - benda_x() - muka)) / 0.7));
          s.vo = tarik ? dekat(s.vo, q.v * dekatnya, dt, 7) : Math.max(0, s.vo - (3.2 + s.vo) * dt * 1.6);
          let x = o.x + s.vo * dt;
          if (tarik) x = Math.max(x, benda_x() + muka + 1.02);
          m.x = x;
          m.condong = tarik ? -0.05 : 0.1 * Math.min(1, s.vo);
          m.raut = 'biasa';
          m.pegang = tarik ? ujungTali() : [null, null];
          m.tunduk = tarik ? 0.18 : 0.1;
        }
        if (!jalan) {
          q.gesek = 0;
          ototSelesai(Math.round(q.x / CM));
        }
      }
    } else if (fase === 'selesai') {
      s.usai += dt;
      bebas = true;
      s.vo = Math.max(0, s.vo - 6 * dt);
      m.x = o.x + s.vo * dt;
      if (tarik) m.x = Math.max(m.x, benda_x() + muka + 1.02);
      m.pegang = tarik ? ujungTali() : [null, null];
      const gagal = q.x < 0.07;
      const u = s.usai;
      if (u > 0.12 && u < 1.75) {
        if (tarik) m.pegang = [m.pegang[0], null];
        m.isyarat = gagal ? 'lelah' : 'sorak';
        m.condong = gagal ? 0.05 : -0.05;
        m.tunduk = gagal ? 0.14 : 0;
        m.toleh = gagal ? 0 : (tarik ? 1 : -1) * 0.8;
      }
      m.raut = gagal ? 'kecewa' : 'senang';
      const h = (u - 0.2) / 0.36;
      o.lompat = !gagal && h > 0 && h < 1 ? 0.24 * 4 * h * (1 - h) : 0;
      if (h < 0) m.jongkok = 0.1;
    } else {
      // everything goes back: the child walks to the thing and takes it home
      q.F = q.gesek = q.t = q.sisa = 0;
      q.v = 0;
      s.siap = false;
      o.lompat = 0;
      const pulang = q.x > 0.004;
      const sisi = tarik ? 1 : -1;
      const kini = o.x > benda_x() ? 1 : -1;
      // to the other side: in front of the thing, and only then towards it
      if (kini !== sisi || (s.sisi !== sisi && o.z > 0.3)) s.keliling = true;
      s.sisi = sisi;
      if (kini === sisi && Math.abs(o.x - benda_x()) > 2.05) s.keliling = false;
      const depan = benda_x() + muka + 0.6;
      const belakang = benda_x() + P.x - 0.62;
      const cepat = lari ? 3.8 : 3.2;
      const yaw = sisi * -R90;
      let tuju: [number, number] = [pulang ? (tarik ? depan : belakang) : tarik ? benda_x() + muka + 2.02 : belakang, 0];
      if (s.keliling) tuju = o.z < 1.7 && kini !== sisi ? [Math.min(o.x + 0.25, Math.max(o.x - 0.25, benda_x() - sisi * 2.1)), 2.1] : [benda_x() + sisi * 2.5, 2];
      const memegang = o.teguh;
      const j = jalanKe(o, s.jalan, dt, tuju[0], tuju[1], yaw, cepat, tarik && !s.keliling && o.z < 0.05 && !pulang);
      Object.assign(m, { x: j.x, z: j.z, yaw: j.yaw });
      if (!s.keliling && j.tiba) {
        if (pulang) {
          m.pegang = pegangan(tarik);
          if (memegang) {
            s.vb = Math.min(3.3, s.vb + 6 * dt, Math.sqrt(2 * 6 * q.x) + 0.06);
            q.x = Math.max(0, q.x - s.vb * dt);
            m.condong = tarik ? 0.16 : -0.13;
            m.kuda = 0.25;
            // hands stay on the thing while it moves
            m.pegang = pegangan(tarik);
            m.x = tarik ? benda_x() + muka + 0.6 : benda_x() + P.x - 0.62;
          }
        } else {
          m.pegang = tarik ? ujungTali() : pegangan(false);
          s.siap = memegang;
        }
      } else if (tarik && !s.keliling && !pulang && Math.cos(o.yaw - yaw) > 0.9) m.pegang = ujungTali();
      if (!pulang || !memegang) s.vb = 0;
      if (lari) m.raut = 'biasa';
      m.toleh = m.toleh ?? (s.siap && !lari ? (tarik ? 1 : -1) * 0.5 : 0);
      if (lari && s.siap) return true;
    }
    if (m.x > 8.2) m.x = 8.2;
    o.langkah(dt, m);

    /* the thing: wheels, springs, load */
    const cepatnya = (q.x - xl) / Math.max(dt, 1e-3);
    const a = lari ? (q.v - vl) / Math.max(dt, 1e-3) : s.vb ? -cepatnya * 0.6 : 0;
    const e = jepit(a, 9);
    s.bak.langkah(dt, e * 1.15);
    s.isi.langkah(dt, e * 3.4);
    s.isi2.langkah(dt, e * 2.2);
    // a free handle sinks a little and swings until it rests
    s.gagang.langkah(dt, alat === 'gerobak' && (tarik || bebas || o.genggam[0] < 0.5) && !(fase === 'siap' && !tarik && Math.abs(o.x - benda_x()) < 3 && o.z < 0.6) ? 95 * 0.34 : 0);
    s.muncul = Math.min(1, s.muncul + dt * 2.6);
    const g = benda.current!;
    const goncang = q.F > 0 && q.x === 0 ? Math.sin(o.waktu * 41) * 0.008 : 0;
    g.position.set(X0 + q.x + goncang, LANTAI_ATAS + 1.6 * (1 - halus(s.muncul)) ** 2, 0);
    g.scale.setScalar(0.6 + 0.4 * halus(s.muncul * 1.4));
    bak.current!.rotation.z = alat === 'gerobak' ? s.bak.a : s.bak.a * 0.35;
    gagangRef.current && (gagangRef.current.rotation.z = s.gagang.a);
    teddy.current!.rotation.z = s.isi.a;
    b1.current!.rotation.z = s.isi2.a * 0.55;
    b2.current!.rotation.z = s.isi2.a * -0.4;
    s.putar -= (q.x - xl) / RODA_G;
    roda.current.forEach((r) => (r.rotation.z = s.putar));
    const t = tali.current!;
    t.visible = tarik && o.genggam[0] > 0.3 && o.x > X0 + q.x + muka;
    if (t.visible) {
      const h = o.tangan[1];
      const [c, n] = [Math.cos(o.yaw), Math.sin(o.yaw)];
      const pakai = o.genggam[1] > 0.5 ? h : o.tangan[0];
      bentukTali(t, [X0 + q.x + muka + (alat === 'gerobak' ? 0.16 : 0.02), LANTAI_ATAS + 0.76, 0], [o.x + c * pakai.x + n * pakai.z, LANTAI_ATAS + pakai.y, o.z - n * pakai.x + c * pakai.z]);
    }
    pita.set(q.x);
    // dust: under the scraping crate, and where a foot pushes off hard
    if (alat === 'kotak' && Math.abs(cepatnya) > 0.3 && Math.random() < dt * 34) debu.lahir({ x: X0 + q.x - 0.9 * Math.sign(cepatnya), y: 0.12, z: acak(-0.8, 0.8), vx: -Math.sign(cepatnya) * acak(0.4, 1), vy: acak(0.2, 0.6), vz: acak(-0.2, 0.2), lama: 0.75, r: acak(0.08, 0.17) });
    o.mendarat = q.F > 0 && kuat > 2 ? (x, z) => { for (let i = 0; i < 3; i++) debu.lahir({ x, y: 0.12, z, vx: (tarik ? 1 : -1) * acak(0.3, 1), vy: acak(0.2, 0.7), vz: acak(-0.4, 0.4), lama: 0.6, r: acak(0.05, 0.11) }); } : null;
    const ada = debu.langkah(dt);
    const sibuk = lari || ada || o.bergerak || !s.bak.diam || !s.isi.diam || s.muncul < 1 || q.x !== xl || (fase === 'siap' && !s.siap) || (fase === 'selesai' && s.usai < 1.9);
    // breathes and blinks for a while, then the device may rest
    s.hidup = sibuk ? 9 : s.hidup - dt;
    return sibuk || s.hidup > 0;
  }, [alat, arah, kuat, fase]);

  const penuh = gayaOtot(kuat);
  const letak = (): V3 => [X0 + s.q.x + (tarik ? muka + 0.12 : alat === 'gerobak' ? -1.25 : -0.95), alat === 'gerobak' ? 1.0 : 1.25, 1.02];
  // one scale for both arrows: equal forces, equal arrows
  const panjang = penuh * SKALA;
  return (
    <>
      <group ref={benda} position={[X0, LANTAI_ATAS, 0]} {...ketukan(() => mulai(otot))}>
        <mesh position={[0, 1.1, 0]} visible={false}><boxGeometry args={[3, 2.4, 2]} /></mesh>
        <group ref={bak}>
          {alat === 'gerobak' ? (
            <>
              <Diam n="gerobak" b={gerobak} />
              <group ref={gagangRef} position={[-1.25, 0.75, 0]}><Diam n="gagang" b={gagang} /></group>
            </>
          ) : (
            <Peti />
          )}
          <group position={[alat === 'gerobak' ? -0.5 : -0.35, alat === 'gerobak' ? 0.74 : 1.02, 0.04]}><group ref={teddy}><Diam n="beruang" b={beruang} m={DOF} /></group></group>
          <group position={[alat === 'gerobak' ? 0.6 : 0.5, alat === 'gerobak' ? 0.74 : 1.15, -0.08]} rotation-y={0.3}><group ref={b1}><Diam n="balok1" b={balok(0.66, '#f2b02c')} /></group></group>
          <group position={[alat === 'gerobak' ? 0.56 : 0.46, alat === 'gerobak' ? 1.4 : 1.81, -0.14]} rotation-y={-0.25}><group ref={b2}><Diam n="balok2" b={balok(0.48, '#3f9a63')} /></group></group>
        </group>
        {alat === 'gerobak' && (
          <>
            <Diam n="rangka-gerobak" b={rangka} />
            {[-0.8, 0.8].flatMap((x, a) => [-0.72, 0.72].map((z, b) => <group key={`${x}${z}`} position={[x, RODA_G, z]} ref={(r) => void (r && (roda.current[a * 2 + b] = r))}><Diam n="roda-gerobak" b={rodaG} scale={[RODA_G, RODA_G, 0.6]} /></group>))}
          </>
        )}
      </group>
      <AnakKecil o={orang} />
      <mesh ref={tali} material={TALI_M} castShadow visible={false}><bufferGeometry /></mesh>
      <PanahGaya jenis="otot" f={() => (s.q.F ? { p: letak(), v: [Math.max(0.2, s.q.F * SKALA), 0, 0] } : fase === 'siap' && s.siap ? { p: letak(), v: [panjang, 0, 0] } : null)} />
      <PanahGaya jenis="gesek" tebal={0.85} geser={[-0.5, 0.42, 0]} f={() => (s.q.gesek ? { p: [X0 + s.q.x - 0.4, 0.3, 1.25], v: [-Math.max(0.2, Math.abs(s.q.gesek) * SKALA), 0, 0] } : null)} />
      <PitaUkur p={pita} y={-2.25} warna={GAYA.otot.warna} />
      <Kolam k={debu} />
    </>
  );
};
const LANTAI_ATAS = 0.09;
const jepit = (x: number, m: number) => Math.max(-m, Math.min(m, x));
export const OtotScene: React.FC = () => {
  const { fase, pindah } = otot.use((s) => s);
  return (
    <Ruang bingkai={{ ...LEBAR, w: 17, h: 7, at: [0.8, 1, 0.2] }}>
      <Kertas w={16.4} d={8.2} x={0.8} z={0.5} bawah judul="Gaya Otot" catatan="Dorongan atau tarikan dari tubuh kita" />
      <Lantai x0={-7} x1={8.6} z={0} d={3.1} motif="licin" />
      <Penggaris nol={X0} cm={CM} y={-2.25} sampai={70} />
      <OrangBarang />
      {fase === 'selesai' && pindah > 0 && <Bendera x={X0 + pindah * CM} z={-1.95} naik={1.05} teks={`${pindah} cm`} kini />}
    </Ruang>
  );
};

/* ------------------------------------------------- 2. friction */
const V0 = { 1: 2.5, 2: 3.6 } as const;
const GX = -4.6;
const DuaKotak: React.FC = () => {
  const { kuat, fase } = gesek.use((s) => s);
  const kotakRef = useRef<Array<THREE.Group | null>>([]);
  const palu = useRef<THREE.Group>(null);
  const debu = useKolam(26);
  const s = useRef({ t: 0, a: { x: 0, v: 0 } as Gerak, b: { x: 0, v: 0 } as Gerak, pen: 0 });
  const [ZA, ZB] = [-1.75, 1.35];
  useLaju((dt) => {
    const q = s.current;
    const lari = fase === 'gerak';
    let gerak = lari;
    if (lari) {
      const awal = q.t < 0.32;
      q.t += dt;
      // the pusher draws back, then hits both boxes in the same moment
      q.pen = q.t < 0.22 ? -0.55 * halus(q.t / 0.22) : Math.min(0.12, -0.55 + (q.t - 0.22) * 6.7);
      if (awal && q.t >= 0.32) {
        q.a.v = q.b.v = V0[kuat];
        dung();
      }
      if (q.t >= 0.32) {
        q.a = langkahGeser(q.a, 0, 1, LANTAI.licin.mu, dt);
        q.b = langkahGeser(q.b, 0, 1, LANTAI.kasar.mu, dt);
        if (!q.a.v && !q.b.v) gesekSelesai(Math.round(q.a.x / CM), Math.round(q.b.x / CM));
      }
    } else {
      q.t = 0;
      q.pen = dekat(q.pen, 0, dt, 6);
      if (fase === 'siap') for (const g of [q.a, q.b]) {
        g.v = 0;
        g.x = dekat(g.x, 0, dt, 5);
      }
      gerak = q.pen !== 0 || (fase === 'siap' && q.a.x + q.b.x !== 0);
    }
    kotakRef.current[0]!.position.x = GX + q.a.x;
    kotakRef.current[1]!.position.x = GX + q.b.x;
    palu.current!.position.x = GX - 1 + q.pen;
    if (q.b.v > 0.3 && Math.random() < dt * 40) debu.lahir({ x: GX + q.b.x - 0.8, y: 0.16, z: ZB + acak(-0.7, 0.7), vx: -acak(0.4, 1.4), vy: acak(0.3, 0.8), vz: 0, lama: 0.8, r: acak(0.1, 0.2) });
    return debu.langkah(dt) || gerak;
  }, [kuat, fase]);
  const panah = (k: 'a' | 'b', z: number, l: number) => () => (s.current[k].v > 0.02 ? { p: [GX + s.current[k].x - 0.62, 0.42, z + 0.98] as V3, v: [-l, 0, 0] as V3 } : null);
  return (
    <>
      {[ZA, ZB].map((z, i) => (
        <group key={z} ref={(r) => void (kotakRef.current[i] = r)} position={[GX, 0.14, z]} {...ketukan(() => mulai(gesek))}>
          <mesh position={[0, 0.8, 0]} visible={false}><boxGeometry args={[2, 1.9, 2]} /></mesh>
          <Peti w={1.7} h={1.35} d={1.5} />
        </group>
      ))}
      <group ref={palu} position={[GX - 1, 0, 0]}>
        <Diam n="pendorong" b={() => [part(kotak(0.24, 0.9, 5, 0.08), '#e2bd8a', { p: [0, 0.8, -0.2] }), ...[ZA, ZB].map((z) => part(kotak(0.12, 0.7, 1, 0.05), '#3f78bd', { p: [0.16, 0.8, z] })), ...batang([-1.5, 0.8, -0.2], [0, 0.8, -0.2], 0.1, '#c08f52'), part(kotak(0.36, 0.42, 1, 0.12), '#d9403a', { p: [-1.6, 0.8, -0.2] })]} />
      </group>
      <PanahGaya jenis="gesek" f={panah('a', ZA, 0.75)} geser={[-0.2, 0.42, 0]} teks="Gaya gesek kecil" />
      <PanahGaya jenis="gesek" tebal={1.3} f={panah('b', ZB, 2.1)} geser={[0.2, 0.5, 0]} teks="Gaya gesek besar" />
      <Kolam k={debu} />
    </>
  );
};
export const GesekScene: React.FC = () => {
  const { fase, hasil } = gesek.use((s) => s);
  const sudah = fase === 'selesai' && hasil;
  return (
    <Ruang bingkai={{ ...LEBAR, w: 15.4, h: 7.6, at: [0, 0.7, 0.3] }}>
      <Kertas w={14.8} d={8.8} z={0.55} bawah judul="Gaya Gesek" catatan="Arahnya selalu melawan gerak benda" />
      <Lantai x0={-7} x1={7} z={-1.75} d={2.36} motif="licin" />
      <Lantai x0={-7} x1={7} z={1.35} d={2.36} motif="kasar" />
      <Teks at={[6.9, 0.19]} s={0.33} rata="kanan">Lantai licin (keramik)</Teks>
      <Teks at={[6.9, -2.92]} s={0.33} rata="kanan">Lantai kasar (anyaman)</Teks>
      <DuaKotak />
      {sudah && <Bendera x={GX + hasil[0] * CM} z={-3.2} teks={`${hasil[0]} cm`} kini />}
      {sudah && <Bendera x={GX + hasil[1] * CM + 1.6} z={0.55} teks={`${hasil[1]} cm`} kini />}
    </Ruang>
  );
};

/* ------------------------------------------------- 3. magnet and nails */
export const geoPaku = () => [part(silinder(0.055, 0.055, 1.1, 14), '#aeb6bd', { p: [0.05, 0, 0], r: [0, 0, R90] }), part(new THREE.ConeGeometry(0.055, 0.2, 14), '#c9d0d6', { p: [0.7, 0, 0], r: [0, 0, -R90] }), part(silinder(0.15, 0.13, 0.05, 20), '#c9d0d6', { p: [-0.52, 0, 0], r: [0, 0, R90] })];
const PAKU: Array<{ x: number; z: number; a: number }> = [{ x: 1.75, z: 0.02, a: 0.25 }, { x: 2.15, z: -0.95, a: -0.5 }, { x: 2.2, z: 0.95, a: 0.9 }, { x: 2.75, z: 0.12, a: 2.6 }, { x: 2.95, z: -1.3, a: 0.2 }, { x: 3.0, z: 1.35, a: -1.1 }];
const UJUNG0 = -4.6; // tip of the magnet at 10 cm
const TipX = (cm: number) => 0.4 - cm * 0.5;
const MagnetPaku: React.FC = () => {
  const { jarak, ulang } = paku.use((s) => s);
  const mag = useRef<THREE.Group>(null);
  const p = useRef<Array<THREE.Group | null>>([]);
  const s = useRef({ x: UJUNG0, ulang, n: PAKU.map((q) => ({ x: q.x, z: q.z, a: q.a, v: 0, lekat: false, dx: 0, dz: 0, y: 0.13, tarik: 0 })) });
  useLaju((dt) => {
    const q = s.current;
    if (q.ulang !== ulang) {
      q.ulang = ulang;
      q.n.forEach((n) => void (n.lekat = false));
    }
    const ke = TipX(jarak);
    const lama = q.x;
    q.x = dekat(q.x, ke, dt, 9);
    let gerak = q.x !== ke;
    let banyak = 0;
    q.n.forEach((n, i) => {
      const asal = PAKU[i];
      if (n.lekat) {
        banyak++;
        // carried by the magnet, turned so that the point touches it
        n.x = dekat(n.x, q.x + 0.72, dt, 22);
        n.z = dekat(n.z, n.dz, dt, 14);
        n.y = dekat(n.y, n.dx, dt, 14);
        n.a = dekat(n.a, Math.PI + n.dz * 0.5, dt, 14);
        n.tarik = 0;
        gerak ||= Math.abs(n.z - n.dz) + Math.abs(n.y - n.dx) > 0.003;
      } else {
        const [dx, dz] = [q.x - n.x + 0.7, -n.z];
        const d = Math.hypot(dx, dz);
        const F = 7.5 / Math.max(0.25, d) ** 2;
        n.tarik = d < 3 ? Math.min(1.25, F * 0.7) : 0;
        if (jarak < 10 && F > 1.35) {
          n.v += F * 3.2 * dt;
          const l = Math.min(d, n.v * dt);
          n.x += (dx / d) * l;
          n.z += (dz / d) * l;
          const arah = Math.atan2(-dz, dx);
          n.a += Math.atan2(Math.sin(arah - n.a), Math.cos(arah - n.a)) * (1 - Math.exp(-dt * 12));
          gerak = true;
          if (d - l < 0.12) {
            const k = q.n.filter((o) => o.lekat).length;
            Object.assign(n, { lekat: true, v: 0, dz: [0, -0.3, 0.3, 0.12, -0.16, 0.4][k], dx: [0.3, 0.45, 0.42, 0.72, 0.75, 0.66][k] });
          }
        } else {
          n.v = 0;
          if (jarak === 10 && !paku.get().lekat) {
            n.x = dekat(n.x, asal.x, dt, 6);
            n.z = dekat(n.z, asal.z, dt, 6);
            n.a = dekat(n.a, asal.a, dt, 6);
            n.y = dekat(n.y, 0.13, dt, 6);
            gerak ||= n.x !== asal.x || n.z !== asal.z || n.a !== asal.a || n.y !== 0.13;
          }
        }
      }
      const g = p.current[i]!;
      g.position.set(n.x, n.y, n.z);
      g.rotation.y = n.a;
    });
    mag.current!.position.x = q.x - 2;
    if (banyak !== paku.get().lekat) pakuLekat(banyak);
    return gerak || Math.abs(q.x - lama) > 1e-4;
  }, [jarak, ulang]);
  return (
    <>
      <group ref={mag} position={[UJUNG0 - 2, 0.06, 0]} ><MagnetBatang p={4} t={0.9} balik /></group>
      {PAKU.map((_, i) => <group key={i} ref={(r) => void (p.current[i] = r)}><Diam n="paku" m={LOGAM} b={geoPaku} scale={1.15} /></group>)}
      {PAKU.map((_, i) => <PanahGaya key={i} jenis="magnet" tebal={0.7} polos={i > 0} f={() => { const n = s.current.n[i]; const d = Math.hypot(s.current.x - n.x, n.z) || 1; return n.lekat || n.tarik < 0.12 ? null : { p: [n.x, 0.62, n.z], v: [((s.current.x - n.x) / d) * n.tarik, 0, (-n.z / d) * n.tarik] }; }} />)}
    </>
  );
};
export const MagnetScene: React.FC = () => {
  const { jarak, lekat } = paku.use((s) => s);
  return (
    <Ruang bingkai={{ w: 15.5, h: 7.4, at: [-1.4, 0.4, 0.2], iso: [0, 8.4, 11], tepat: [0, 16, 0.2] }}>
      <Kertas w={14.8} d={8.2} x={-1.4} z={0.4} bawah judul="Gaya Magnet" catatan="Bekerja tanpa menyentuh" />
      <Penggaris nol={0.4} cm={-0.5} y={-2.1} sampai={10} tiap={5} s={0.4} />
      <Ruas r={putus([0.4, 2.2], [0.4, -2.05], 0.3)} warna="#b9a3e6" w={0.05} />
      <Tanda at={[TipX(jarak) - 2, 1.75, 0]} kuat>{jarak === 0 ? 'Dekat sekali' : `Jarak ${jarak} cm`}</Tanda>
      <Teks at={[2.6, -2.76]} s={0.42} warna={lekat ? GAYA.magnet.tinta : '#6b6862'}>{lekat ? `${lekat} paku menempel` : 'Paku besi'}</Teks>
      <MagnetPaku />
    </Ruang>
  );
};

/* ------------------------------------------------- 4. gravity */
export const geoApel = () => [part(putar([[0, 0.16], [0.2, 0.03], [0.4, 0.05], [0.66, 0.38], [0.8, 0.9], [0.7, 1.28], [0.42, 1.42], [0.13, 1.26], [0, 1.14]], 40), (p) => gradasi('#c4222c', '#f0b04a', Math.max(0, p.y - 0.85) * 1.1 * (0.6 + 0.4 * Math.sin(Math.atan2(p.z, p.x) * 3 + 1)) + (Math.sin(Math.atan2(p.z, p.x) * 17) + 1) * 0.05)), ...lekuk([[0, 1.12, 0], [0.03, 1.4, 0], [0.12, 1.62, 0]], 0.035, '#6b4a2b'), part(bola(16, 10), '#5aa845', { p: [0.36, 1.6, 0], r: [0.3, 0, 0.35], s: [0.3, 0.035, 0.15] })];
const geoBulu = () => {
  const lengkung = (t: number): V3 => [-0.9 + 1.8 * t, 0.16 * Math.sin(t * Math.PI), 0];
  const helai = new THREE.PlaneGeometry(1, 1, 30, 8).rotateX(-R90);
  const a = helai.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const t = a.getX(i) + 0.5;
    const k = a.getZ(i) * 2;
    const l = 0.33 * Math.sin(Math.min(1, t * 1.12) ** 0.75 * Math.PI) ** 0.7 * (t < 0.16 ? t / 0.16 : 1);
    const c = lengkung(0.12 + 0.88 * t);
    a.setXYZ(i, c[0] + Math.abs(k) * l * 0.35, c[1] + 0.02 - k * k * l * 0.22, k * l);
  }
  helai.computeVertexNormals();
  return [part(helai, (p) => gradasi('#8dbdea', '#e9f4fd', 0.5 + 0.5 * Math.sin(p.x * 46 - Math.abs(p.z) * 30))), ...pipa([lengkung(0), lengkung(0.35), lengkung(0.7), lengkung(1)], (t) => 0.028 * (1 - 0.8 * t), () => '#ffffff', 20, 8)];
};
const BULU_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
const TINGGI = 6;
const JX: Record<JatuhId, number> = { apel: -3, bola: 0, bulu: 3 };
const JR: Record<JatuhId, number> = { apel: 0, bola: 0.66, bulu: 0.12 };
const IDS: JatuhId[] = ['apel', 'bola', 'bulu'];
const TigaBenda: React.FC = () => {
  const { udara, fase } = jatuhan.use((s) => s);
  const g = useRef<Record<string, THREE.Group | null>>({});
  const jepit = useRef<Record<string, THREE.Group | null>>({});
  const s = useRef({ t: 0, buka: 0, n: Object.fromEntries(IDS.map((i) => [i, { y: TINGGI, v: 0, diam: false, lompat: 0 }])) as Record<JatuhId, { y: number; v: number; diam: boolean; lompat: number }> });
  useLaju((dt) => {
    const q = s.current;
    const lari = fase === 'gerak';
    q.buka = dekat(q.buka, fase === 'siap' ? 0 : 1, dt, 18);
    let gerak = lari || (q.buka !== 0 && q.buka !== 1);
    if (lari) q.t += dt;
    else q.t = 0;
    IDS.forEach((id) => {
      const n = q.n[id];
      if (lari && !n.diam && q.t > 0.12) {
        const k = udara ? JATUH[id].udara : 0;
        // small steps keep the bounce heights the same on slow and fast screens
        for (let i = 0; i < 4 && !n.diam; i++) {
          const h = dt / 4;
          n.v -= (GRAV - (k ? Math.sign(-n.v) * GRAV * (n.v / k) ** 2 : 0)) * h;
          n.y += n.v * h;
          if (n.y <= 0) {
            if (!n.lompat++) jatuhSampai(id, q.t - 0.12);
            n.y = 0;
            n.v = -n.v * (id === 'bola' ? 0.62 : id === 'apel' ? 0.22 : 0);
            if (n.v < 0.55) Object.assign(n, { v: 0, diam: true });
          }
        }
      } else if (fase === 'siap') {
        Object.assign(n, { v: 0, diam: false, lompat: 0 });
        n.y = dekat(n.y, TINGGI, dt, 6);
        gerak ||= n.y !== TINGGI;
      }
      const o = g.current[id]!;
      const jalan = id === 'bulu' && udara && lari && !n.diam ? Math.min(1, (TINGGI - n.y) / 0.8) * Math.min(1, n.y / 0.8) : 0;
      const a = q.t * 3.6;
      o.position.set(JX[id] + jalan * 0.75 * Math.sin(a), 0.16 + JR[id] + n.y, 0);
      o.rotation.z = jalan * 0.55 * Math.cos(a) + (id === 'bulu' && !udara ? -R90 * Math.min(1, (TINGGI - n.y) * 0.5) * Math.min(1, n.y) : 0);
      o.rotation.y = jalan * 0.6 * Math.sin(a * 0.5);
      jepit.current[id]!.rotation.z = q.buka * 0.9;
    });
    if (lari && IDS.every((i) => q.n[i].diam)) jatuhSelesai();
    return gerak;
  }, [udara, fase]);
  const panah = (id: JatuhId, l: number) => () => {
    const n = s.current.n[id];
    return n.diam ? null : { p: [g.current[id]?.position.x ?? JX[id], 0.16 + JR[id] + n.y - 0.1, 0.9] as V3, v: [0, -l, 0] as V3 };
  };
  return (
    <>
      {IDS.map((id) => (
        <React.Fragment key={id}>
          <group ref={(r) => void (jepit.current[id] = r)} position={[JX[id], TINGGI + (id === 'apel' ? 1.9 : id === 'bola' ? 1.62 : 0.62), 0]}>
            <Diam n="jepit" b={() => [part(kotak(0.12, 0.42, 0.3, 0.05), '#f2b02c', { p: [-0.13, -0.12, 0], r: [0, 0, 0.2] }), part(kotak(0.12, 0.42, 0.3, 0.05), '#f2b02c', { p: [0.13, -0.12, 0], r: [0, 0, -0.2] })]} />
          </group>
          <Diam n={`tali-${id}`} b={() => batang([0, 0, 0], [0, 7.9 - (TINGGI + (id === 'apel' ? 1.9 : id === 'bola' ? 1.62 : 0.62)), 0], 0.05, '#6d747b')} position={[JX[id], TINGGI + (id === 'apel' ? 1.9 : id === 'bola' ? 1.62 : 0.62), 0]} />
          <group ref={(r) => void (g.current[id] = r)} position={[JX[id], TINGGI, 0]} {...ketukan(() => mulai(jatuhan))}>
            <mesh visible={false}><sphereGeometry args={[1.1, 10, 8]} /></mesh>
            {id === 'apel' ? <Diam n="apel" b={geoApel} /> : id === 'bola' ? <Diam n="bola" b={geoBola} scale={0.66} rotation={[0.3, 0, 0.35]} /> : <Diam n="bulu" m={BULU_M} b={geoBulu} />}
          </group>
        </React.Fragment>
      ))}
      <PanahGaya jenis="gravitasi" f={panah('apel', 1.5)} geser={[-1.3, 0.3, 0]} />
      <PanahGaya jenis="gravitasi" f={panah('bola', 1.35)} polos />
      <PanahGaya jenis="gravitasi" f={panah('bulu', 0.7)} polos tebal={0.8} />
    </>
  );
};
export const GravitasiScene: React.FC = () => {
  const { waktu, udara, fase } = jatuhan.use((s) => s);
  return (
    <Ruang bingkai={{ w: 15, h: 10.4, at: [0, 3.9, 0], iso: [0, 3.4, 15], tepat: [0, 0.6, 18] }}>
      <Kertas w={14} d={7.6} z={0.4} bawah judul="Gaya Gravitasi" catatan="Menarik semua benda ke bawah" />
      <Diam n="gawang" b={() => [part(kotak(11.4, 0.34, 0.5, 0.1), '#dcae73', { p: [0, 8.05, 0] }), ...[-1, 1].flatMap((k) => [part(kotak(0.36, 8, 0.5, 0.1), '#dcae73', { p: [k * 5.4, 4.05, 0] }), part(kotak(0.9, 0.24, 2.3, 0.09), '#c08f52', { p: [k * 5.4, 0.16, 0] })])]} />
      <Diam n="alas-jatuh" m={DOF} b={() => [part(kotak(9.4, 0.14, 2.6, 0.06), '#7fa98d', { p: [0, 0.09, 0] }), part(kotak(9.1, 0.02, 2.3, 0.008), '#8fbb9e', { p: [0, 0.165, 0] })]} />
      <TigaBenda />
      {IDS.map((id) => fase !== 'siap' && waktu[id] !== undefined && <Tanda key={id} at={[JX[id], id === 'bulu' ? 1.1 : 2.1, 0.4]} kuat>{`${JATUH[id].nama}: ${waktu[id]!.toFixed(1).replace('.', ',')} detik`}</Tanda>)}
      {!udara && <Diam n="tabung-hampa" m={KACA_M} bayang={false} b={() => [part(kotak(10.2, 7.7, 3, 0.2), '#ffffff', { p: [0, 3.95, 0] })]} />}
      {!udara && <Tanda at={[0, 7.3, 1.5]} kecil>Ruang tanpa udara</Tanda>}
    </Ruang>
  );
};
const KACA_M = new THREE.MeshPhysicalMaterial({ color: '#dcecf6', transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false });

/* ------------------------------------------------- 5. springs */
const JARI = 1.75;
const KAIN = 1.25; // height of the sheet
/** Round elastic sheet whose middle is pushed down by `h`. */
const Kain: React.FC<{ h: React.RefObject<number> }> = ({ h }) => {
  const g = useMemo(() => new THREE.RingGeometry(0.001, JARI, 48, 16).rotateX(-R90), []);
  const lama = useRef(9);
  useLaju(() => {
    if (Math.abs(lama.current - h.current) < 1e-4) return;
    lama.current = h.current;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i)) / JARI;
      p.setY(i, h.current * (h.current > 0 ? Math.cos(r * R90) : 1 - Math.min(1, r) ** 0.85));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  }, []);
  return <mesh geometry={g} receiveShadow><meshStandardMaterial color="#39434f" roughness={0.75} side={THREE.DoubleSide} /></mesh>;
};
const TRX = -0.4;
const Trampolin: React.FC = () => {
  const { tinggi, fase } = pegas.use((s) => s);
  const h0 = 1.4 + tinggi * 1.15;
  const b = useRef<THREE.Group>(null);
  const kain = useRef(0);
  const s = useRef({ y: h0, v: 0, t: 0, pegas: 0, n: 0, kv: 0 });
  useLaju((dt) => {
    const q = s.current;
    let gerak = fase === 'gerak';
    if (gerak) {
      q.t += dt;
      const naik = q.v > 0;
      for (let i = 0; i < 8; i++) {
        const n = langkahPantul({ x: q.y, v: q.v }, dt / 8, 190, 1.25);
        [q.y, q.v, q.pegas] = [n.x, n.v, n.pegas];
      }
      if (!naik && q.v > 0 && q.y < 0) {
        q.n++;
        if (q.n < 7) pop();
        pegas.set({ pantul: q.n });
      }
      if (q.t > 1 && Math.abs(q.v) < 0.12 && q.y < 0.02) pegasSelesai();
    } else {
      q.pegas = 0;
      if (fase === 'siap') {
        Object.assign(q, { v: 0, t: 0, n: 0 });
        q.y = dekat(q.y, h0, dt, 6);
        gerak = q.y !== h0;
      }
    }
    // the sheet follows the ball while they touch, then swings out
    if (q.y < 0) {
      q.kv = q.v;
      kain.current = q.y;
    } else if (kain.current !== 0) {
      q.kv += (-kain.current * 900 - q.kv * 14) * dt;
      kain.current += q.kv * dt;
      if (Math.abs(kain.current) + Math.abs(q.kv) * 0.02 < 0.003) kain.current = 0;
      gerak = true;
    }
    const pipih = Math.min(0.16, Math.max(0, -q.y) * 0.4);
    b.current!.position.y = KAIN + 0.62 * (1 - pipih) + q.y;
    b.current!.scale.set(1 + pipih * 0.5, 1 - pipih, 1 + pipih * 0.5);
    return gerak;
  }, [tinggi, fase]);
  return (
    <group position={[TRX, 0.05, 0]}>
      <Diam n="trampolin-rangka" b={() => [part(new THREE.TorusGeometry(JARI + 0.28, 0.2, 16, 64).scale(1, 1, 0.55), '#2f74c8', { p: [0, KAIN, 0], r: [R90, 0, 0] }), ...Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + 0.26).flatMap((a) => [...batang([Math.cos(a) * 2, KAIN - 0.05, Math.sin(a) * 2], [Math.cos(a) * 2.1, 0.08, Math.sin(a) * 2.1], 0.065, '#9aa3ab'), part(silinder(0.12, 0.14, 0.12, 18), '#2f343a', { p: [Math.cos(a) * 2.1, 0.06, Math.sin(a) * 2.1] })])]} />
      <group position-y={KAIN}><Kain h={kain} /></group>
      <group ref={b} position={[0, KAIN + h0, 0]} {...ketukan(() => mulai(pegas))}><mesh visible={false}><sphereGeometry args={[1.6, 10, 8]} /></mesh><Diam n="bola" b={geoBola} scale={0.62} rotation={[0.3, 0, 0.35]} /></group>
      <PanahGaya jenis="pegas" tebal={1.15} geser={[1.5, -0.1, 0]} f={() => (s.current.pegas > 3 ? { p: [0, KAIN + s.current.y + 0.15, 1.05], v: [0, Math.min(2.6, 0.6 + s.current.pegas * 0.022), 0] } : null)} />
      <PanahGaya jenis="gravitasi" tebal={0.8} geser={[1.6, 0.2, 0]} f={() => (s.current.y > 0.1 && fase !== 'selesai' ? { p: [0, KAIN + s.current.y + 0.35, 0.85], v: [0, -0.95, 0] } : null)} />
    </group>
  );
};
const KX = -5.2; // slingshot
const LONTAR = 0.108; // one cm
const ty = 1.75;
const Ketapel: React.FC = () => {
  const { tarik, fase, catat } = pegas.use((s) => s);
  const b = useRef<THREE.Group>(null);
  const kantong = useRef<THREE.Group>(null);
  const [k1, k2] = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const debu = useKolam(14);
  const s = useRef({ r: tarik * 0.3, rv: 0, t: 0, x: 0, y: 0, a: 0 });
  const jauh = jarakKetapel(tarik) * LONTAR;
  useLaju((dt) => {
    const q = s.current;
    const R = 0.34;
    let gerak = fase === 'gerak';
    if (gerak) {
      const tl = q.t;
      q.t += dt;
      const Tl = 0.09; // the band snaps back
      if (q.t < Tl) {
        q.r = tarik * 0.3 * (1 - (q.t / Tl) ** 2);
        [q.x, q.y] = [-q.r, ty];
      } else {
        if (tl < Tl) {
          q.rv = -tarik * 5;
          lepas();
        }
        // flight: from the fork down to the mark on the ruler, on a true parabola
        const T = 0.62 + 0.09 * tarik;
        const u = Math.min(1, (q.t - Tl) / T);
        const tt = u * T;
        const vy = (R - ty + (GRAV * T * T) / 2) / T;
        q.x = jauh * u;
        q.y = ty + vy * tt - (GRAV * tt * tt) / 2;
        if (u >= 1) {
          for (let i = 0; i < 9; i++) debu.lahir({ x: KX + jauh, y: 0.12, z: 0, vx: acak(-1.6, 1.6), vy: acak(0.3, 1), vz: acak(-1.2, 1.2), lama: 0.8, r: acak(0.1, 0.2) });
          pegasSelesai();
        }
        q.a -= dt * 9;
        q.rv += (-q.r * 900 - q.rv * 16) * dt;
        q.r += q.rv * dt;
      }
    } else if (fase === 'siap') {
      q.t = 0;
      const ke = tarik * 0.3;
      q.r = dekat(q.r, ke, dt, 9);
      q.rv = 0;
      const pulang = q.x > 0.05;
      q.x = pulang ? dekat(q.x, 0, dt, 7) : -q.r;
      q.y = dekat(q.y || ty, ty, dt, 7);
      gerak = q.r !== ke || pulang || q.y !== ty;
    } else {
      q.rv += (-q.r * 900 - q.rv * 16) * dt;
      q.r += q.rv * dt;
      if (Math.abs(q.r) + Math.abs(q.rv) * 0.03 > 0.004) gerak = true;
      else q.r = q.rv = 0;
    }
    const m: V3 = [KX - q.r, ty, 0];
    antara(k1.current!, [KX, ty + 0.12, 0.62], [m[0], m[1], 0.16], 0.05 - 0.016 * Math.min(1, Math.abs(q.r)));
    antara(k2.current!, [KX, ty + 0.12, -0.62], [m[0], m[1], -0.16], 0.05 - 0.016 * Math.min(1, Math.abs(q.r)));
    kantong.current!.position.set(m[0] - 0.03, m[1], 0);
    b.current!.position.set(KX + q.x + (q.x <= 0 ? 0.3 : 0.3 * Math.max(0, 1 - q.x * 2)), q.y, 0);
    b.current!.rotation.z = q.a;
    return debu.langkah(dt) || gerak;
  }, [tarik, fase]);
  return (
    <>
      <Diam n="ketapel" position={[KX, 0.05, 0]} {...ketukan(() => mulai(pegas))} b={() => [part(kotak(1.9, 0.3, 1.9, 0.1), '#c08f52', { p: [0, 0.15, 0] }), ...pipa([[0, 0.2, 0], [0, 0.62, 0], [0, 0.95, 0]], () => 0.17, () => '#8a5a30', 10, 16), ...[-1, 1].flatMap((k) => [...pipa([[0, 0.8, 0], [0, 1.12, k * 0.36], [0, 1.45, k * 0.58], [0, 1.98, k * 0.62]], (t) => 0.165 - 0.035 * t, (t) => (t > 0.86 ? '#c9955f' : '#8a5a30'), 22, 16), part(cincin(0.15, 0.045, 24), '#e2653a', { p: [0, 1.82, k * 0.62], r: [R90, 0, 0] })])]} />
      <mesh ref={k1} geometry={TALI} material={KARET_M} castShadow />
      <mesh ref={k2} geometry={TALI} material={KARET_M} castShadow />
      <group ref={kantong}><Diam n="kantong" b={() => [part(kotak(0.07, 0.4, 0.44, 0.03), '#7a4a2a')]} /></group>
      <group ref={b} {...ketukan(() => mulai(pegas))}><mesh visible={false}><sphereGeometry args={[0.8, 8, 6]} /></mesh><Diam n="bola" b={geoBola} scale={0.3} /></group>
      <PanahGaya jenis="pegas" geser={[0.2, 0.45, 0]} f={() => (fase === 'siap' || s.current.t < 0.09 ? { p: [KX - s.current.r, ty + 0.75, 0], v: [0.4 + 0.42 * tarik, 0, 0] } : null)} />
      {catat.map((c) => <Bendera key={c.tarik} x={KX + c.cm * LONTAR} z={-1.7} teks={`${c.tarik} cm`} kini={c.tarik === tarik && fase === 'selesai'} label={`${c.cm} cm`} warna="#a85a06" />)}
      <Kolam k={debu} />
    </>
  );
};
const KARET_M = new THREE.MeshPhysicalMaterial({ color: '#e2653a', roughness: 0.45, clearcoat: 0.5 });
export const PegasScene: React.FC = () => {
  const alat = pegas.use((s) => s.alat);
  const pantul = pegas.use((s) => s.pantul);
  return alat === 'trampolin' ? (
    <Ruang key="t" bingkai={{ w: 13.5, h: 8.6, at: [0, 3, 0], iso: [0, 5, 14], tepat: [0, 0.6, 18] }}>
      <Kertas w={12.6} d={7.6} z={0.4} bawah judul="Gaya Pegas" catatan="Kain meregang, lalu mendorong balik" />
      <Trampolin />
      {pantul > 0 && <Teks at={[4.6, 0.4]} s={0.95} tangan warna="#a85a06">{pantul}</Teks>}
      {pantul > 0 && <Teks at={[4.6, -0.5]} s={0.42} warna="#6b6862">pantulan</Teks>}
    </Ruang>
  ) : (
    <Ruang key="k" bingkai={{ w: 16.4, h: 7.4, at: [0.2, 1.2, 0.2], iso: [-3.6, 6.4, 13], tepat: [0, 16, 0.2] }}>
      <Kertas w={15.6} d={7.8} x={0.2} z={0.4} bawah judul="Gaya Pegas" catatan="Makin jauh ditarik, makin kuat dorongannya" />
      <Lantai x0={KX + 1.4} x1={7.4} z={0} d={2.4} motif="karet" />
      <Penggaris nol={KX} cm={LONTAR} y={-1.75} sampai={110} />
      <Ketapel />
    </Ruang>
  );
};
