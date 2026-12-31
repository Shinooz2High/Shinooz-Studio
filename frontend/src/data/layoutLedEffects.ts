import { KeyboardLayoutId } from '../types/studio';
import { ProceduralEffectId } from '../utils/color';
import { StudioGifItem } from './studioGifCatalog';

export interface LayoutLedEffectItem {
  id: ProceduralEffectId;
  layouts: KeyboardLayoutId[] | 'all';
  nameVi: string;
  nameEn: string;
  accent: [string, string];
}

export const LAYOUT_BADGE_LABELS: Record<KeyboardLayoutId, { vi: string; en: string }> = {
  '98': { vi: 'Layout 98% (97 phím)', en: '98% Layout (97 Keys)' },
  '75_82': { vi: 'Layout 75% (82 phím)', en: '75% Layout (82 Keys)' },
  '75_80_knob': { vi: 'Layout 75% Knob (80 phím)', en: '75% Knob Layout (80 Keys)' },
  '75_80_tft': { vi: 'Layout 75% TFT (80 phím)', en: '75% TFT Layout (80 Keys)' },
  '65': { vi: 'Layout 65% (68 phím · ATK RS6)', en: '65% Layout (68 Keys · ATK RS6)' },
  '60': { vi: 'Layout 60% (61 phím)', en: '60% Layout (61 Keys)' },
};

export const LAYOUT_LED_EFFECTS: LayoutLedEffectItem[] = [
  // ---- Layout 60% (Aula WIN 60 HE / Pro / Max / SE) ----
  {
    id: 'rubyHeartbeat',
    layouts: ['60'],
    nameVi: 'Nhịp Tim Ruby & Sóng Băng',
    nameEn: 'Ruby Heartbeat & Ice Wave',
    accent: ['#ff0c20', '#00e1ff'],
  },
  {
    id: 'ecgToHeart',
    layouts: ['60'],
    nameVi: 'Sóng ECG → Tim Đỏ Ruby',
    nameEn: 'ECG Pulse → Ruby Heart',
    accent: ['#00d7ff', '#ff0f23'],
  },
  {
    id: 'sakuraRuby',
    layouts: ['60'],
    nameVi: 'Hoa Anh Đào & Tim Ruby',
    nameEn: 'Sakura Petals & Ruby Heart',
    accent: ['#ff9bc8', '#ff1c3c'],
  },
  {
    id: 'crystalFrostHeart',
    layouts: ['60'],
    nameVi: 'Băng Pha Lê & Tim Rực Lửa',
    nameEn: 'Frost Aurora & Ember Heart',
    accent: ['#8cebff', '#ff2d1e'],
  },
  {
    id: 'heartSpiral',
    layouts: ['60'],
    nameVi: 'Xoắn Ốc Pha Lê & Tim Đỏ',
    nameEn: 'Crystal Spiral & Ruby Heart',
    accent: ['#46c3ff', '#ff122a'],
  },
  {
    id: 'rapidTrigger60',
    layouts: ['60'],
    nameVi: '60% Rapid Trigger Surge',
    nameEn: '60% Rapid Trigger Surge',
    accent: ['#00d2ff', '#10b981'],
  },
  {
    id: 'cyberPulse60',
    layouts: ['60'],
    nameVi: '60% Xung Cyber Neon',
    nameEn: '60% Cyber Neon Pulse',
    accent: ['#ff0080', '#00e6ff'],
  },
  {
    id: 'galaxyOrbit60',
    layouts: ['60'],
    nameVi: '60% Quỹ Đạo Ngân Hà',
    nameEn: '60% Galaxy Orbit',
    accent: ['#8232ff', '#28d2ff'],
  },
  {
    id: 'lavaLamp60',
    layouts: ['60'],
    nameVi: '60% Dòng Chảy Dung Nham',
    nameEn: '60% Magma Flow',
    accent: ['#ff320a', '#ffd228'],
  },

  // ---- Layout 75% (Attack Shark X82 Pro HE, Aula F75 / S75) ----
  {
    id: 'esportsWasd75',
    layouts: ['75_82', '75_80_knob', '75_80_tft'],
    nameVi: '75% Esports WASD & Hàng F',
    nameEn: '75% Esports WASD & F-Row',
    accent: ['#ff143c', '#00c3ff'],
  },
  {
    id: 'aurora75',
    layouts: ['75_82', '75_80_knob', '75_80_tft'],
    nameVi: '75% Cực Quang Phương Bắc',
    nameEn: '75% Northern Aurora',
    accent: ['#0af5a0', '#8c4bff'],
  },
  {
    id: 'synthwave75',
    layouts: ['75_82', '75_80_knob', '75_80_tft'],
    nameVi: '75% Chân Trời Synthwave',
    nameEn: '75% Synthwave Horizon',
    accent: ['#ff288c', '#00ebff'],
  },
  {
    id: 'plasmaCore75',
    layouts: ['75_82', '75_80_knob', '75_80_tft'],
    nameVi: '75% Lõi Plasma Đa Sắc',
    nameEn: '75% Plasma Core',
    accent: ['#a855f7', '#06b6d4'],
  },

  // ---- Layout 98% (Monka 3098 Pro v2) ----
  {
    id: 'numpadPulse98',
    layouts: ['98'],
    nameVi: '98% Lò Phản Ứng Numpad',
    nameEn: '98% Numpad Reactor Pulse',
    accent: ['#b423ff', '#00f0ff'],
  },
  {
    id: 'tftSpotlight98',
    layouts: ['98'],
    nameVi: '98% Hào Quang TFT & Hàng F',
    nameEn: '98% TFT Halo & F-Row',
    accent: ['#ffbe28', '#1ed7ff'],
  },
  {
    id: 'dualZone98',
    layouts: ['98'],
    nameVi: '98% Song Vùng Phím + Numpad',
    nameEn: '98% Dual-Zone Main & Numpad',
    accent: ['#0ac891', '#ff4696'],
  },
  {
    id: 'radarSweep98',
    layouts: ['98'],
    nameVi: '98% Quét Radar 360°',
    nameEn: '98% 360° Radar Sweep',
    accent: ['#041810', '#28ff9b'],
  },

  // ---- Layout 65% (ATK RS6 · 68 phím Hall Effect) ----
  {
    id: 'atkApex65',
    layouts: ['65'],
    nameVi: 'ATK RS6 Apex Đỏ Đen',
    nameEn: 'ATK RS6 Apex Crimson',
    accent: ['#dc1430', '#fff0f5'],
  },
  {
    id: 'rapidTrigger65',
    layouts: ['65'],
    nameVi: '65% Rapid Trigger 8K',
    nameEn: '65% Rapid Trigger 8K',
    accent: ['#00ebff', '#10b981'],
  },
  {
    id: 'iceBlade65',
    layouts: ['65'],
    nameVi: '65% Lưỡi Băng (Ice Blade)',
    nameEn: '65% Ice Blade Shimmer',
    accent: ['#46d2ff', '#ebfaff'],
  },
  {
    id: 'carbonEmber65',
    layouts: ['65'],
    nameVi: '65% Carbon & Than Hồng',
    nameEn: '65% Carbon & Ember',
    accent: ['#eb480c', '#ffd750'],
  },
  {
    id: 'prismSplit65',
    layouts: ['65'],
    nameVi: '65% Lăng Kính Đối Xứng',
    nameEn: '65% Mirrored Prism',
    accent: ['#ff3b82', '#38e8ff'],
  },
  {
    id: 'arrowCluster65',
    layouts: ['65'],
    nameVi: '65% Xung Cụm Phím Mũi Tên',
    nameEn: '65% Arrow & Nav Pulse',
    accent: ['#ff5a00', '#ffe646'],
  },
  {
    id: 'neonHorizon65',
    layouts: ['65'],
    nameVi: '65% Đường Chân Trời Neon',
    nameEn: '65% Neon Horizon',
    accent: ['#9b37ff', '#00ebff'],
  },
  {
    id: 'sunsetDrift65',
    layouts: ['65'],
    nameVi: '65% Hoàng Hôn Trôi',
    nameEn: '65% Sunset Drift',
    accent: ['#ff5f41', '#eb4191'],
  },
  {
    id: 'vaporGrid65',
    layouts: ['65'],
    nameVi: '65% Lưới Vaporwave',
    nameEn: '65% Vaporwave Grid',
    accent: ['#ff41b9', '#23ebe6'],
  },

  // ---- Universal (All Layouts) ----
  {
    id: 'rainbowWave',
    layouts: 'all',
    nameVi: 'Sóng Cầu Vồng',
    nameEn: 'Rainbow Wave',
    accent: ['#ff3b30', '#38bdf8'],
  },
  {
    id: 'cyberpunk',
    layouts: 'all',
    nameVi: 'Cyberpunk Neon',
    nameEn: 'Cyberpunk Neon',
    accent: ['#ec2496', '#12e0f5'],
  },
  {
    id: 'matrix',
    layouts: 'all',
    nameVi: 'Mưa Matrix',
    nameEn: 'Matrix Rain',
    accent: ['#052e16', '#22c55e'],
  },
  {
    id: 'fire',
    layouts: 'all',
    nameVi: 'Ngọn Lửa',
    nameEn: 'Fire',
    accent: ['#dc2626', '#facc15'],
  },
  {
    id: 'ocean',
    layouts: 'all',
    nameVi: 'Đại Dương',
    nameEn: 'Ocean',
    accent: ['#043080', '#18e6d7'],
  },
  {
    id: 'starlight',
    layouts: 'all',
    nameVi: 'Bầu Trời Sao Lấp Lánh',
    nameEn: 'Starlight Twinkle',
    accent: ['#0f172a', '#7dd3fc'],
  },
  {
    id: 'breatheAurora',
    layouts: 'all',
    nameVi: 'Hô Hấp Đa Sắc',
    nameEn: 'Aurora Breathe',
    accent: ['#34d399', '#a855f7'],
  },
  {
    id: 'knightRider',
    layouts: 'all',
    nameVi: 'Tia Quét Laser',
    nameEn: 'Laser Scanner Beam',
    accent: ['#1f060c', '#ff1437'],
  },
  {
    id: 'candyPop',
    layouts: 'all',
    nameVi: 'Kẹo Ngọt Pastel',
    nameEn: 'Pastel Candy Wave',
    accent: ['#ff82d2', '#73f5d7'],
  },
  {
    id: 'thunderStorm',
    layouts: 'all',
    nameVi: 'Bão Sấm Sét',
    nameEn: 'Thunder Storm',
    accent: ['#1c3469', '#e1f5ff'],
  },
];

export function getLayoutLedEffects(layout: KeyboardLayoutId): {
  exclusive: LayoutLedEffectItem[];
  universal: LayoutLedEffectItem[];
} {
  const exclusive = LAYOUT_LED_EFFECTS.filter(
    (item) => item.layouts !== 'all' && item.layouts.includes(layout)
  );
  const universal = LAYOUT_LED_EFFECTS.filter((item) => item.layouts === 'all');
  return { exclusive, universal };
}

export function getDefaultEffectForLayout(layout: KeyboardLayoutId): ProceduralEffectId {
  const { exclusive } = getLayoutLedEffects(layout);
  return exclusive[0]?.id ?? 'rainbowWave';
}

export function isEffectForLayout(effectId: ProceduralEffectId, layout: KeyboardLayoutId): boolean {
  const item = LAYOUT_LED_EFFECTS.find((e) => e.id === effectId);
  if (!item) return true;
  return item.layouts === 'all' || item.layouts.includes(layout);
}

/** Normalize layout variants (e.g. 75_80_knob / 75_80_tft -> 75_82) for GIF matching. */
function normalizeLayoutGroup(layout: KeyboardLayoutId): KeyboardLayoutId {
  if (layout === '75_80_knob' || layout === '75_80_tft') return '75_82';
  return layout;
}

/** Detect which layout a Studio GIF item was primarily designed for (null = universal). */
export function detectGifLayout(item: StudioGifItem): KeyboardLayoutId | null {
  const hay = `${item.name} ${item.file}`.toUpperCase();
  if (hay.includes('WIN60') || hay.includes('MAD60')) return '60';
  if (hay.includes('RS6') || hay.includes('ATK') || hay.includes('HERO68')) return '65';
  if (hay.includes('F75') || hay.includes('S75') || hay.includes('X82') || hay.includes('K1')) return '75_82';
  if (hay.includes('3098') || hay.includes('98')) return '98';
  return null;
}

/** Filter or prioritize Studio GIFs for the active keyboard layout. */
export function getStudioGifsForLayout(
  catalog: StudioGifItem[],
  layout: KeyboardLayoutId,
  onlyLayout: boolean
): StudioGifItem[] {
  const targetGroup = normalizeLayoutGroup(layout);
  const matched: StudioGifItem[] = [];
  const generic: StudioGifItem[] = [];
  const others: StudioGifItem[] = [];

  for (const item of catalog) {
    const tag = detectGifLayout(item);
    if (tag === targetGroup) matched.push(item);
    else if (tag === null) generic.push(item);
    else others.push(item);
  }

  if (onlyLayout) {
    return matched.length > 0 ? [...matched, ...generic] : [...generic, ...others];
  }
  return [...matched, ...generic, ...others];
}
