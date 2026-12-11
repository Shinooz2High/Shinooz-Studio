import {
  BOARD_HEIGHT_U,
  BOARD_WIDTH_U,
  INDICATOR_STRIP_RECT,
  KeyDef,
  MONKA_3098_KEYS,
  TFT_SCREEN_RECT,
} from './monka3098Layout';
import {
  AULA_WIN60_BOARD_HEIGHT_U,
  AULA_WIN60_BOARD_WIDTH_U,
  AULA_WIN60_HE_KEYS,
} from './aulaWin60Layout';
import { X82_BOARD_HEIGHT_U, X82_BOARD_WIDTH_U, X82_PRO_HE_KEYS } from './x82ProHeLayout';
import { KeyboardLayoutId, KeyboardModelProfile } from '../types/studio';

export interface LayoutTemplate {
  id: KeyboardLayoutId;
  labelVi: string;
  labelEn: string;
  widthU: number;
  heightU: number;
  keys: KeyDef[];
  tftRect?: { x: number; y: number; width: number; height: number };
  indicatorRect?: { x: number; y: number; width: number; height: number };
}

// Exact 82-key 75% Compact Hall Effect layout (Attack Shark X82 Pro HE) — 16.0U x 6.25U, 0 overlaps
export const ATTACK_SHARK_X82_KEYS: KeyDef[] = [
  // Row 0 (y = 0): 14 keys (Esc + F1..F12 + Del)
  { id: 'esc', label: 'Esc', defaultSlot: 1, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'f1', label: 'F1', defaultSlot: 2, x: 1.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f2', label: 'F2', defaultSlot: 3, x: 2.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f3', label: 'F3', defaultSlot: 4, x: 3.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f4', label: 'F4', defaultSlot: 5, x: 4.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f5', label: 'F5', defaultSlot: 6, x: 5.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f6', label: 'F6', defaultSlot: 7, x: 6.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f7', label: 'F7', defaultSlot: 8, x: 7.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f8', label: 'F8', defaultSlot: 9, x: 8.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f9', label: 'F9', defaultSlot: 10, x: 9.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f10', label: 'F10', defaultSlot: 11, x: 10.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f11', label: 'F11', defaultSlot: 12, x: 11.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f12', label: 'F12', defaultSlot: 13, x: 12.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'del', label: 'Del', defaultSlot: 119, x: 15.0, y: 0, width: 1, height: 1, group: 'mod' },

  // Row 1 (y = 1.25): 15 keys
  { id: 'grave', label: '`', subLabel: '~', defaultSlot: 19, x: 0, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '1', label: '1', subLabel: '!', defaultSlot: 20, x: 1, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '2', label: '2', subLabel: '@', defaultSlot: 21, x: 2, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '3', label: '3', subLabel: '#', defaultSlot: 22, x: 3, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '4', label: '4', subLabel: '$', defaultSlot: 23, x: 4, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '5', label: '5', subLabel: '%', defaultSlot: 24, x: 5, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '6', label: '6', subLabel: '^', defaultSlot: 25, x: 6, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '7', label: '7', subLabel: '&', defaultSlot: 26, x: 7, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '8', label: '8', subLabel: '*', defaultSlot: 27, x: 8, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '9', label: '9', subLabel: '(', defaultSlot: 28, x: 9, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '0', label: '0', subLabel: ')', defaultSlot: 29, x: 10, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'minus', label: '-', subLabel: '_', defaultSlot: 30, x: 11, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'equal', label: '=', subLabel: '+', defaultSlot: 31, x: 12, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'backspace', label: 'Bksp', defaultSlot: 103, x: 13, y: 1.25, width: 2, height: 1, group: 'mod' },
  { id: 'home', label: 'Home', defaultSlot: 117, x: 15.0, y: 1.25, width: 1, height: 1, group: 'mod' },

  // Row 2 (y = 2.25): 15 keys
  { id: 'tab', label: 'Tab', defaultSlot: 37, x: 0, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 38, x: 1.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 39, x: 2.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 40, x: 3.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 41, x: 4.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 42, x: 5.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'y', label: 'Y', defaultSlot: 43, x: 6.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 44, x: 7.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 45, x: 8.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 46, x: 9.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 47, x: 10.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 48, x: 11.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 49, x: 12.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 67, x: 13.5, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  { id: 'pgup', label: 'PgUp', defaultSlot: 118, x: 15.0, y: 2.25, width: 1, height: 1, group: 'mod' },

  // Row 3 (y = 3.25): 14 keys
  { id: 'caps', label: 'Caps', defaultSlot: 55, x: 0, y: 3.25, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 56, x: 1.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 57, x: 2.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 58, x: 3.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 59, x: 4.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 60, x: 5.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 61, x: 6.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'j', label: 'J', defaultSlot: 62, x: 7.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 63, x: 8.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 64, x: 9.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 65, x: 10.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 66, x: 11.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 85, x: 12.75, y: 3.25, width: 2.25, height: 1, group: 'mod' },
  { id: 'pgdn', label: 'PgDn', defaultSlot: 121, x: 15.0, y: 3.25, width: 1, height: 1, group: 'mod' },

  // Row 4 (y = 4.25): 14 keys
  { id: 'lshift', label: 'Shift', defaultSlot: 73, x: 0, y: 4.25, width: 2.25, height: 1, group: 'mod' },
  { id: 'z', label: 'Z', defaultSlot: 74, x: 2.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'x', label: 'X', defaultSlot: 75, x: 3.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'c', label: 'C', defaultSlot: 76, x: 4.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'v', label: 'V', defaultSlot: 77, x: 5.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'b', label: 'B', defaultSlot: 78, x: 6.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'n', label: 'N', defaultSlot: 79, x: 7.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'm', label: 'M', defaultSlot: 80, x: 8.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'comma', label: ',', subLabel: '<', defaultSlot: 81, x: 9.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'period', label: '.', subLabel: '>', defaultSlot: 82, x: 10.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'slash', label: '/', subLabel: '?', defaultSlot: 83, x: 11.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'rshift', label: 'Shift', defaultSlot: 84, x: 12.25, y: 4.25, width: 1.75, height: 1, group: 'mod' },
  { id: 'up', label: '▲', defaultSlot: 101, x: 14.0, y: 4.25, width: 1, height: 1, group: 'arrow' },
  { id: 'end', label: 'End', defaultSlot: 120, x: 15.0, y: 4.25, width: 1, height: 1, group: 'mod' },

  // Row 5 (y = 5.25): 10 keys
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 91, x: 0, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 92, x: 1.25, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 93, x: 2.5, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 94, x: 3.75, y: 5.25, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 95, x: 10.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 96, x: 11.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'rctrl', label: 'Ctrl', defaultSlot: 98, x: 12.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'left', label: '◀', defaultSlot: 99, x: 13.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'down', label: '▼', defaultSlot: 100, x: 14.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'right', label: '▶', defaultSlot: 102, x: 15.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
];

// 65% Layout (68 keys) derived cleanly from 75% minus F-row
const LAYOUT_65_KEYS: KeyDef[] = ATTACK_SHARK_X82_KEYS.filter((k) => k.y >= 1.25).map((k) => ({
  ...k,
  y: Number((k.y - 1.25).toFixed(2)),
}));

export const LAYOUT_TEMPLATES: Record<KeyboardLayoutId, LayoutTemplate> = {
  '98': {
    id: '98',
    labelVi: '98% Full Numpad + TFT (97 phím)',
    labelEn: '98% Full Numpad + TFT (97 Keys)',
    widthU: BOARD_WIDTH_U,
    heightU: BOARD_HEIGHT_U,
    keys: MONKA_3098_KEYS,
    tftRect: TFT_SCREEN_RECT,
    indicatorRect: INDICATOR_STRIP_RECT,
  },
  '75_82': {
    id: '75_82',
    labelVi: '75% Hall Effect (83 phím · X82 Pro HE)',
    labelEn: '75% Hall Effect (83 Keys · X82 Pro HE)',
    widthU: X82_BOARD_WIDTH_U,
    heightU: X82_BOARD_HEIGHT_U,
    keys: X82_PRO_HE_KEYS,
  },
  '65': {
    id: '65',
    labelVi: '65% Compact (68 phím)',
    labelEn: '65% Compact (68 Keys)',
    widthU: 16.0,
    heightU: 5.0,
    keys: LAYOUT_65_KEYS,
  },
  '60': {
    id: '60',
    labelVi: '60% Hall Effect (61 phím · Aula WIN 60 HE)',
    labelEn: '60% Hall Effect (61 Keys · Aula WIN 60 HE)',
    widthU: AULA_WIN60_BOARD_WIDTH_U,
    heightU: AULA_WIN60_BOARD_HEIGHT_U,
    keys: AULA_WIN60_HE_KEYS,
  },
};

export const DEFAULT_KEYBOARD_MODELS: KeyboardModelProfile[] = [
  {
    id: 'monka-3098-pro-v2',
    name: 'Monka 3098 Pro v2',
    brand: 'Monka',
    layout: '98',
    vid: '05AC',
    pid: '024F',
    usagePage: 'FF13',
    protocol: 'sonix_rkgk890',
    hasTft: true,
    builtin: true,
    notes: 'Layout 98% (97 phím) + Màn hình TFT 160×96 · SONiX HID',
    webDriverUrl: '',
  },
  {
    id: 'attack-shark-x82-pro-he',
    name: 'Attack Shark X82 Pro HE',
    brand: 'Attack Shark',
    layout: '75_82',
    vid: '3151',
    pid: '5030',
    usagePage: 'FFFF',
    protocol: 'ry5088',
    hasTft: false,
    builtin: true,
    notes: 'Layout 75% Hall Effect (83 phím) · RY5088 Native HID · Rapid Trigger · SOCD · 8000Hz',
    webDriverUrl: '',
  },
  {
    id: 'aula-win60-he',
    name: 'Aula WIN 60 HE',
    brand: 'Aula',
    layout: '60',
    vid: '2E3C',
    pid: 'C365',
    usagePage: 'FF1B',
    protocol: 'aula_win60_hed',
    hasTft: false,
    builtin: true,
    notes: 'Layout 60% Hall Effect (61 phím) · Aula HED HID · 0.08–3.4mm · Rapid Trigger · SOCD · 8000Hz',
    webDriverUrl: 'https://hero.aulastar.com/',
  },
  {
    id: 'aula-win60-he-pro',
    name: 'Aula WIN 60 HE Pro',
    brand: 'Aula',
    layout: '60',
    vid: '8089',
    pid: '0009',
    usagePage: 'FF12',
    protocol: 'aula_win60_sayo',
    hasTft: false,
    builtin: true,
    notes: 'Layout 60% Hall Effect (61 phím) · SayoDevice / HED HID · Beast Mode · Rapid Trigger · 8000Hz',
    webDriverUrl: 'https://hero.aulastar.com/',
  },
  {
    id: 'aula-win60-he-max',
    name: 'Aula WIN 60 HE Max',
    brand: 'Aula',
    layout: '60',
    vid: '1CA2',
    pid: '1902',
    usagePage: 'FFA0',
    protocol: 'aula_win60_magnet',
    hasTft: false,
    builtin: true,
    notes: 'Layout 60% Hall Effect (61 phím) · Magnet / HED HID · 0.01mm Ultra-Precision · SOCD · 8000Hz',
    webDriverUrl: 'https://magnet.aulastar.com/',
  },
  {
    id: 'aula-win60-he-se',
    name: 'Aula WIN 60 HE SE',
    brand: 'Aula',
    layout: '60',
    vid: '2E3C',
    pid: 'C365',
    usagePage: 'FF1B',
    protocol: 'aula_win60_hed',
    hasTft: false,
    builtin: true,
    notes: 'Layout 60% Hall Effect (61 phím) · Standard Edition · Aula HED HID · Rapid Trigger · SOCD · 8000Hz',
    webDriverUrl: 'https://hero.aulastar.com/',
  },
];
