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
  stinkUntil: number;
  speedBoostUntil: number;
  bones: number;
  superSmell: boolean;
  astroSeqNext: number;
  pooAt: number;
  pooEndAt: number;
  // YOGA secret level
  yogaSeqNext: number;
  hasDownwardDogPower: boolean;
  downwardDogUntil: number;
  downwardDogCooldownUntil: number;
  // Easter egg
  easterEggFound: boolean;
  sparklyPoo: boolean;
  // Scene spawn routing
  streetEntryFrom: string;
  // Zombie Possum mode
  zombieUntil: number;
  // TRASH secret level
  trashSeqNext: number;
  hasMegaStench: boolean;
  megaStenchUntil: number;
  megaStenchCooldownUntil: number;
  // J jellyfish vomit penalty
  jEatenAt: number;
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
  stinkUntil: 0,
  speedBoostUntil: 0,
  bones: 0,
  superSmell: false,
  astroSeqNext: 0,
  pooAt: Date.now() + 70000 + Math.random() * 40000,
  pooEndAt: 0,
  yogaSeqNext: 0,
  hasDownwardDogPower: false,
  downwardDogUntil: 0,
  downwardDogCooldownUntil: 0,
  easterEggFound: false,
  sparklyPoo: false,
  streetEntryFrom: '',
  zombieUntil: 0,
  trashSeqNext: 0,
  hasMegaStench: false,
  megaStenchUntil: 0,
  megaStenchCooldownUntil: 0,
  jEatenAt: 0,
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
  store.stinkUntil = 0;
  store.speedBoostUntil = 0;
  store.bones = 0;
  store.superSmell = false;
  store.astroSeqNext = 0;
  store.pooAt = Date.now() + 70000 + Math.random() * 40000;
  store.pooEndAt = 0;
  store.yogaSeqNext = 0;
  store.hasDownwardDogPower = false;
  store.downwardDogUntil = 0;
  store.downwardDogCooldownUntil = 0;
  store.easterEggFound = false;
  store.sparklyPoo = false;
  store.streetEntryFrom = '';
  store.zombieUntil = 0;
  store.trashSeqNext = 0;
  store.hasMegaStench = false;
  store.megaStenchUntil = 0;
  store.megaStenchCooldownUntil = 0;
  store.jEatenAt = 0;
}

export function isStatusActive(until: number): boolean {
  return Date.now() < until;
}

export function statusTimeLeft(until: number): number {
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}
