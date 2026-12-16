import { createStore } from './createStore';
import { CLARIFICATION_CARDS, ImpactEnvState } from '../science/hydrology';

export type ImpactSubLab = '2a' | '2b';

export interface ImpactState extends ImpactEnvState {
  subLab: ImpactSubLab;
  activeCardId: string | null;
  sortedCards: Record<string, 'membantu' | 'merusak'>;
}

const initial: ImpactState = {
  subLab: '2a',
  forestCover: 'lebat',
  surfaceType: 'berpori',
  riverCleanliness: 'bersih',
  groundwaterExtraction: 'wajar',
  stormActive: false,
  activeCardId: null,
  sortedCards: {},
};

export const impactStore = createStore<ImpactState>(initial);
export const useImpact = impactStore.use;

export function previewClarificationCard(cardId: string, bucket?: 'membantu' | 'merusak') {
  const card = CLARIFICATION_CARDS.find((c) => c.id === cardId);
  if (!card) return;
  impactStore.set((s) => ({
    ...card.previewEnv,
    activeCardId: cardId,
    sortedCards: bucket ? { ...s.sortedCards, [cardId]: bucket } : s.sortedCards,
  }));
}
