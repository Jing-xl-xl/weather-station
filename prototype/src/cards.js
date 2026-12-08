const BASE = import.meta.env.BASE_URL || '/';

export const CARD_SCENES = [
  { id: 'cloud', label: '云台' },
  { id: 'canopy', label: '树冠' },
  { id: 'dune', label: '沙丘' },
  { id: 'tundra', label: '苔原' },
  { id: 'cliff', label: '海崖' },
];
export const CARD_WEATHERS = [
  { id: 'classic', label: 'SUNNY', zh: '晴', accent: '#d6a552' },
  { id: 'cloudy', label: 'CLOUDY', zh: '多云', accent: '#9cae9f' },
  { id: 'overcast', label: 'OVERCAST', zh: '阴', accent: '#8f9691' },
  { id: 'fog', label: 'FOG', zh: '雾', accent: '#a6ada3' },
  { id: 'rain', label: 'RAIN', zh: '雨', accent: '#668b98' },
  { id: 'snow', label: 'SNOW', zh: '雪', accent: '#b9ced2' },
  { id: 'wind', label: 'WIND', zh: '风', accent: '#91aa98' },
  { id: 'storm', label: 'STORM', zh: '暴风雨', accent: '#596878' },
];
export const CARD_PHASES = [
  { id: 'dawn', label: '晨', en: 'DAWN', accent: '#d7a58b' },
  { id: 'day', label: '日', en: 'DAY', accent: '#d9c27b' },
  { id: 'dusk', label: '暮', en: 'DUSK', accent: '#bf8068' },
  { id: 'night', label: '夜', en: 'NIGHT', accent: '#50677b' },
];

const sceneMap = Object.fromEntries(CARD_SCENES.map((s) => [s.id, s]));
const weatherMap = Object.fromEntries(CARD_WEATHERS.map((w) => [w.id, w]));
const phaseMap = Object.fromEntries(CARD_PHASES.map((p) => [p.id, p]));

export const CARD_TOTAL = CARD_SCENES.length * CARD_WEATHERS.length * CARD_PHASES.length;

export const CARD_CATALOG = CARD_SCENES.flatMap((scene) =>
  CARD_WEATHERS.flatMap((weather) =>
    CARD_PHASES.map((phase) => {
      const id = `${scene.id}_${weather.id}_${phase.id}`;
      return {
        id,
        sceneId: scene.id,
        sceneLabel: scene.label,
        weatherId: weather.id,
        weatherLabel: weather.label,
        weatherZh: weather.zh,
        phaseId: phase.id,
        phaseLabel: phase.label,
        phaseEn: phase.en,
        title: `${scene.label} · ${weather.zh} · ${phase.label}`,
        subtitle: `${weather.label} / ${phase.en}`,
        accent: phase.accent || weather.accent,
        weatherAccent: weather.accent,
        image: `${BASE}cards/${scene.id}/${weather.id}/${phase.id}.webp`,
        thumb: `${BASE}cards/thumbs/${scene.id}/${weather.id}/${phase.id}.webp`,
      };
    })
  )
);

export const CARD_MAP = Object.fromEntries(CARD_CATALOG.map((card) => [card.id, card]));

export function cardIdFor({ sceneId = 'cloud', weather = 'classic', timePhase = 'day' } = {}) {
  return `${sceneId}_${weather}_${timePhase}`;
}
export function cardFor(entry) {
  return CARD_MAP[entry?.cardId || cardIdFor(entry)] || CARD_MAP.cloud_classic_day;
}
export function cardCountsByScene() {
  return Object.fromEntries(CARD_SCENES.map((s) => [s.id, { total: 32, collected: 0 }]));
}
export function normalizeUnlockMap(raw) {
  return raw && typeof raw === 'object' ? raw : {};
}
export { sceneMap, weatherMap, phaseMap };
