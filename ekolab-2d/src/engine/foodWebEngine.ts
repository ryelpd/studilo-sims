import type {
  AbioticConditions,
  AbioticImpactResult,
  DisruptionImpactDirection,
  EcosystemConditionState,
  EcosystemId,
  EcosystemPreset,
  FoodChainPath,
  FoodWebDisruptionResult,
  FoodWebLink,
  Organism,
  OrganismImpact,
  PopulationChange,
} from '../types/ecosystem';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Menghitung dampak kondisi abiotik (cahaya, air, suhu) terhadap state diorama
 * dan kesehatan produsen serta konsumen secara deterministik.
 */
export function evaluateAbioticImpact(
  conditions: AbioticConditions,
  preset?: EcosystemPreset,
): AbioticImpactResult {
  const cahaya = clamp(conditions.cahaya, 0, 100);
  const air = clamp(conditions.air, 0, 100);
  const suhu = clamp(conditions.suhu, 0, 100);

  // Suhu optimal ekosistem berada di sekitar 45–65 pada skala 0–100
  const suhuComfort = clamp(100 - Math.abs(suhu - 55) * 2.2, 0, 100);

  const photosynthesisRate = Math.round(
    clamp(0.5 * cahaya + 0.4 * air + 0.1 * suhuComfort, 0, 100),
  );
  const producerHealth = Math.round(
    clamp(0.45 * cahaya + 0.45 * air + 0.1 * suhuComfort, 0, 100),
  );
  const consumerHealth = Math.round(
    clamp(0.65 * producerHealth + 0.2 * air + 0.15 * suhuComfort, 0, 100),
  );
  const overallHealth = Math.round(
    clamp(0.5 * producerHealth + 0.5 * consumerHealth, 0, 100),
  );

  let conditionState: EcosystemConditionState = 'normal';
  let summary =
    'Kondisi cahaya matahari, air, dan suhu seimbang. Tumbuhan berfotosintesis dengan baik dan hewan mendapatkan cukup makanan.';

  if (air < 32 || cahaya < 28 || suhu > 85) {
    conditionState = 'kering';
    summary =
      air < 32
        ? 'Ketersediaan air sangat rendah! Tumbuhan layu sehingga makanan bagi hewan herbivora berkurang.'
        : cahaya < 28
          ? 'Cahaya matahari terlalu redup! Fotosintesis melambat dan pertumbuhan produsen menurun.'
          : 'Suhu terlalu panas! Tumbuhan dan hewan mengalami stres lingkungan.';
  } else if (cahaya >= 70 && air >= 70 && suhuComfort >= 70) {
    conditionState = 'subur';
    summary =
      'Cahaya matahari dan air sangat melimpah! Produsen tumbuh subur, menghasilkan banyak oksigen dan energi bagi seluruh komunitas.';
  }

  const bioticFeedbackNote =
    preset?.bioticFeedbackText ??
    'Akar tumbuhan membantu menahan tanah dan menjaga kelembapan, sedangkan daun gugur diuraikan pengurai menjadi humus penyubur tanah.';

  return {
    conditionState,
    producerHealth,
    consumerHealth,
    photosynthesisRate,
    overallHealth,
    summary,
    bioticFeedbackNote,
  };
}

export interface LinkValidationResult {
  valid: boolean;
  reason: string;
  warning?: string;
}

/**
 * Memvalidasi apakah arah panah jaring-jaring makanan (from -> to) sesuai
 * dengan aliran energi (dimakan oleh / mengalirkan energi ke).
 */
export function validateFoodWebLink(
  fromOrganism: Organism,
  toOrganism: Organism,
  existingLinks: FoodWebLink[],
): LinkValidationResult {
  if (fromOrganism.id === toOrganism.id) {
    return {
      valid: false,
      reason: 'Makhluk hidup tidak bisa memakan dirinya sendiri.',
    };
  }

  const alreadyExists = existingLinks.some(
    (link) => link.from === fromOrganism.id && link.to === toOrganism.id,
  );
  if (alreadyExists) {
    return {
      valid: false,
      reason: `Hubungan ${fromOrganism.name} → ${toOrganism.name} sudah terpasang.`,
    };
  }

  // Dekomposer (level 0) bisa menerima energi dari organisme mana saja (level 1..4)
  if (toOrganism.trophicLevel === 0) {
    return {
      valid: true,
      reason: `${fromOrganism.name} yang mati akan diuraikan oleh ${toOrganism.name} menjadi nutrisi tanah.`,
    };
  }

  // Siklus nutrisi: Dekomposer (0) -> Produsen (1)
  if (fromOrganism.trophicLevel === 0 && toOrganism.trophicLevel === 1) {
    return {
      valid: true,
      reason: `Nutrisi hasil penguraian ${fromOrganism.name} menyuburkan ${toOrganism.name}.`,
    };
  }

  if (fromOrganism.trophicLevel === 0 && toOrganism.trophicLevel > 1) {
    return {
      valid: false,
      reason:
        'Pengurai mengembalikan nutrisi ke Produsen (tumbuhan/fitoplankton), bukan langsung ke hewan pemangsa.',
    };
  }

  // Aliran energi normal harus dari tingkat trofik lebih rendah atau setara (mis. katak -> ular di level 3) ke lebih tinggi
  if (toOrganism.trophicLevel < fromOrganism.trophicLevel) {
    return {
      valid: false,
      reason: `Periksa arah panah! Energi mengalir dari sumber makanan (${toOrganism.name}) menuju pemakannya (${fromOrganism.name}).`,
    };
  }

  if (
    fromOrganism.trophicLevel === 1 &&
    toOrganism.trophicLevel === 1
  ) {
    return {
      valid: false,
      reason: 'Produsen membuat makanannya sendiri lewat fotosintesis, tidak memakan produsen lain.',
    };
  }

  return {
    valid: true,
    reason: `Tepat! Energi berpindah dari ${fromOrganism.name} ke ${toOrganism.name}.`,
  };
}

/**
 * Menemukan semua jalur rantai makanan dari Produsen hingga Konsumen Puncak / Pengurai.
 */
export function findFoodChains(
  organisms: Organism[],
  links: FoodWebLink[],
  maxChains = 24,
): FoodChainPath[] {
  const byId = new Map(organisms.map((o) => [o.id, o]));
  const outgoing = new Map<string, string[]>();

  for (const link of links) {
    if (!byId.has(link.from) || !byId.has(link.to)) continue;
    const list = outgoing.get(link.from) ?? [];
    list.push(link.to);
    outgoing.set(link.from, list);
  }

  const producers = organisms.filter((o) => o.trophicLevel === 1);
  const results: FoodChainPath[] = [];

  function dfs(currentId: string, path: string[], visited: Set<string>): void {
    if (results.length >= maxChains) return;

    const currentOrg = byId.get(currentId);
    const nextIds = (outgoing.get(currentId) ?? []).filter((id) => !visited.has(id));

    // Berhenti jika mencapai pengurai atau tidak ada pemangsa lanjutan (dan panjang >= 2)
    if (currentOrg?.trophicLevel === 0 || nextIds.length === 0) {
      if (path.length >= 2) {
        const reachesDecomposer = currentOrg?.trophicLevel === 0;
        const hasDecomposerLink = (outgoing.get(currentId) ?? []).some(
          (id) => byId.get(id)?.trophicLevel === 0,
        );
        results.push({
          id: `chain-${results.length + 1}`,
          organismIds: [...path],
          isCompleteCycle: reachesDecomposer || hasDecomposerLink,
        });
      }
      return;
    }

    for (const nextId of nextIds) {
      visited.add(nextId);
      path.push(nextId);
      dfs(nextId, path, visited);
      path.pop();
      visited.delete(nextId);
    }
  }

  for (const producer of producers) {
    const visited = new Set<string>([producer.id]);
    dfs(producer.id, [producer.id], visited);
  }

  return results;
}

/**
 * Mengembalikan daftar ID mangsa dan pemangsa yang valid berdasarkan referensi ekosistem
 * untuk fitur bantu "Sorot Kemungkinan Mangsa/Pemangsa".
 */
export function getPossiblePreyAndPredators(
  organismId: string,
  presetLinks: FoodWebLink[],
): { preyIds: string[]; predatorIds: string[] } {
  const preyIds = presetLinks
    .filter((l) => l.to === organismId)
    .map((l) => l.from);
  const predatorIds = presetLinks
    .filter((l) => l.from === organismId)
    .map((l) => l.to);

  return {
    preyIds: Array.from(new Set(preyIds)),
    predatorIds: Array.from(new Set(predatorIds)),
  };
}

/**
 * Mensimulasikan dampak gangguan populasi satu organisme terhadap seluruh
 * jaring-jaring makanan secara deterministik.
 */
export function simulateFoodWebDisruption(
  ecosystemId: EcosystemId,
  organisms: Organism[],
  links: FoodWebLink[],
  targetOrganismId: string,
  change: PopulationChange,
): FoodWebDisruptionResult {
  const byId = new Map(organisms.map((o) => [o.id, o]));
  const target = byId.get(targetOrganismId);

  const impacts: Record<string, OrganismImpact> = {};
  for (const org of organisms) {
    impacts[org.id] = {
      organismId: org.id,
      direction: 'stabil',
      deltaScore: 0,
      reason: 'Populasi masih seimbang.',
    };
  }

  if (!target || change === 'normal') {
    return {
      ecosystemId,
      targetOrganismId,
      change: 'normal',
      impacts,
      summary: 'Semua populasi berada dalam kondisi seimbang dan harmonis.',
      affectedCount: 0,
      ecosystemStability: 100,
    };
  }

  const preyOf = new Map<string, string[]>();
  const predatorsOf = new Map<string, string[]>();
  for (const link of links) {
    const pList = preyOf.get(link.to) ?? [];
    pList.push(link.from);
    preyOf.set(link.to, pList);

    const predList = predatorsOf.get(link.from) ?? [];
    predList.push(link.to);
    predatorsOf.set(link.from, predList);
  }

  const setImpact = (
    orgId: string,
    direction: DisruptionImpactDirection,
    deltaScore: number,
    reason: string,
  ) => {
    const existing = impacts[orgId];
    if (!existing) return;
    // Pertahankan dampak yang lebih kuat jika sudah terpengaruh
    if (Math.abs(deltaScore) > Math.abs(existing.deltaScore)) {
      impacts[orgId] = { organismId: orgId, direction, deltaScore, reason };
    }
  };

  if (change === 'turun' || change === 'hilang') {
    const isGone = change === 'hilang';
    setImpact(
      target.id,
      isGone ? 'terancam' : 'turun',
      isGone ? -100 : -60,
      isGone
        ? `${target.name} hilang dari ekosistem.`
        : `Populasi ${target.name} menurun drastis.`,
    );

    // Kasus khusus: Pengurai hilang/menurun -> Produsen kekurangan nutrisi tanah
    if (target.trophicLevel === 0) {
      for (const org of organisms) {
        if (org.trophicLevel === 1) {
          setImpact(
            org.id,
            'turun',
            isGone ? -65 : -40,
            `Nutrisi tanah berkurang karena ${target.name} tidak menguraikan sisa organisme.`,
          );
        } else if (org.trophicLevel >= 2) {
          setImpact(
            org.id,
            'turun',
            isGone ? -45 : -25,
            `Sumber makanan dari produsen ikut menyusut.`,
          );
        }
      }
    } else {
      // 1. Pemangsa target kekurangan makanan -> turun
      const directPredators = (predatorsOf.get(target.id) ?? []).filter(
        (id) => (byId.get(id)?.trophicLevel ?? 0) > 0,
      );
      for (const predId of directPredators) {
        const pred = byId.get(predId);
        if (!pred) continue;
        const altPreyCount = (preyOf.get(predId) ?? []).filter(
          (id) => id !== target.id,
        ).length;
        const penalty = altPreyCount === 0 ? (isGone ? -75 : -50) : isGone ? -45 : -30;
        setImpact(
          predId,
          altPreyCount === 0 && isGone ? 'terancam' : 'turun',
          penalty,
          altPreyCount === 0
            ? `${pred.name} kehilangan satu-satunya sumber makanan (${target.name}).`
            : `${pred.name} kekurangan makanan karena ${target.name} berkurang.`,
        );
      }

      // 2. Mangsa target mengalami peledakan populasi karena pemangsanya berkurang -> naik
      const directPrey = (preyOf.get(target.id) ?? []).filter(
        (id) => (byId.get(id)?.trophicLevel ?? 0) > 0,
      );
      for (const preyId of directPrey) {
        const prey = byId.get(preyId);
        if (!prey) continue;
        const boost = isGone ? 60 : 40;
        setImpact(
          preyId,
          'naik',
          boost,
          `Populasi ${prey.name} meningkat pesat karena pemangsanya (${target.name}) berkurang.`,
        );

        // 3. Kaskade trofik: makanan dari mangsa yang melonjak akan habis dimakan -> turun
        const secondaryPrey = (preyOf.get(preyId) ?? []).filter(
          (id) => (byId.get(id)?.trophicLevel ?? 0) > 0 && id !== target.id,
        );
        for (const secId of secondaryPrey) {
          const sec = byId.get(secId);
          if (!sec) continue;
          setImpact(
            secId,
            'turun',
            isGone ? -50 : -35,
            `${sec.name} banyak dimakan oleh ${prey.name} yang populasinya melonjak.`,
          );
        }
      }
    }
  } else if (change === 'naik') {
    setImpact(
      target.id,
      'naik',
      65,
      `Populasi ${target.name} meningkat pesat.`,
    );

    // Mangsa target habis dimakan -> turun
    const directPrey = (preyOf.get(target.id) ?? []).filter(
      (id) => (byId.get(id)?.trophicLevel ?? 0) > 0,
    );
    for (const preyId of directPrey) {
      const prey = byId.get(preyId);
      if (!prey) continue;
      setImpact(
        preyId,
        'turun',
        -55,
        `${prey.name} berkurang drastis karena dimakan oleh ${target.name} yang melonjak.`,
      );
    }

    // Pemangsa target mendapat banyak makanan -> naik
    const directPredators = (predatorsOf.get(target.id) ?? []).filter(
      (id) => (byId.get(id)?.trophicLevel ?? 0) > 0,
    );
    for (const predId of directPredators) {
      const pred = byId.get(predId);
      if (!pred) continue;
      setImpact(
        predId,
        'naik',
        35,
        `${pred.name} mendapat lebih banyak makanan dari ${target.name}.`,
      );
    }
  }

  const affected = Object.values(impacts).filter((i) => i.direction !== 'stabil');
  const totalSeverity = affected.reduce(
    (sum, item) => sum + Math.abs(item.deltaScore),
    0,
  );
  const avgSeverity = organisms.length > 0 ? totalSeverity / organisms.length : 0;
  const ecosystemStability = Math.round(clamp(100 - avgSeverity * 1.35, 10, 100));

  const verb =
    change === 'hilang'
      ? 'hilang'
      : change === 'turun'
        ? 'menurun drastis'
        : 'meningkat pesat';

  const upNames = affected
    .filter((i) => i.direction === 'naik' && i.organismId !== target.id)
    .map((i) => byId.get(i.organismId)?.name)
    .filter(Boolean);
  const downNames = affected
    .filter(
      (i) =>
        (i.direction === 'turun' || i.direction === 'terancam') &&
        i.organismId !== target.id,
    )
    .map((i) => byId.get(i.organismId)?.name)
    .filter(Boolean);

  const parts: string[] = [`Jika ${target.name} ${verb}:`];
  if (upNames.length > 0) {
    parts.push(`${upNames.join(', ')} cenderung meningkat (↑).`);
  }
  if (downNames.length > 0) {
    parts.push(`${downNames.join(', ')} terancam menurun (↓).`);
  }
  if (upNames.length === 0 && downNames.length === 0) {
    parts.push('Belum ada rantai penghubung yang terpasang ke organisme ini.');
  }

  return {
    ecosystemId,
    targetOrganismId,
    change,
    impacts,
    summary: parts.join(' '),
    affectedCount: affected.length,
    ecosystemStability,
  };
}
