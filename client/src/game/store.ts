export interface GameStore {
  collectedLetters: Set<string>;
  stickyPawsUntil: number;
  ratKingUntil: number;
  squeakBarkUntil: number;
  mouthFull: boolean;
  extendedReachUntil: number;
  lightningUntil: number;
  invisibleUntil: number;
  invisibilityCooldownUntil: number;
  hasOctopusPower: boolean;
  bbqBites: number;
  streetRespawnItems: string[];
  suspicionMeter: number;
  catDistractedUntil: number;
}

const store: GameStore = {
  collectedLetters: new Set<string>(),
  stickyPawsUntil: 0,
  ratKingUntil: 0,
  squeakBarkUntil: 0,
  mouthFull: false,
  extendedReachUntil: 0,
  lightningUntil: 0,
  invisibleUntil: 0,
  invisibilityCooldownUntil: 0,
  hasOctopusPower: false,
  bbqBites: 0,
  streetRespawnItems: [],
  suspicionMeter: 0,
  catDistractedUntil: 0,
};

export function getStore(): GameStore {
  return store;
}

export function resetStore(): void {
  store.collectedLetters = new Set<string>();
  store.stickyPawsUntil = 0;
  store.ratKingUntil = 0;
  store.squeakBarkUntil = 0;
  store.mouthFull = false;
  store.extendedReachUntil = 0;
  store.lightningUntil = 0;
  store.invisibleUntil = 0;
  store.invisibilityCooldownUntil = 0;
  store.hasOctopusPower = false;
  store.bbqBites = 0;
  store.streetRespawnItems = [];
  store.suspicionMeter = 0;
  store.catDistractedUntil = 0;
}

export function isStatusActive(until: number): boolean {
  return Date.now() < until;
}

export function statusTimeLeft(until: number): number {
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}
