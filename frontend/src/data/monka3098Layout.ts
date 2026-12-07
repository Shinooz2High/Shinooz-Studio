export interface KeyDef {
  id: string;
  label: string;
  subLabel?: string;
  defaultSlot: number;
  x: number;
  y: number;
  width: number;
  height: number;
  group: 'func' | 'alpha' | 'mod' | 'arrow' | 'numpad';
  repairedHint?: boolean;
}

export const BOARD_WIDTH_U = 20.375;
export const BOARD_HEIGHT_U = 6.25;

// 160x96 TFT Display widget positioned on Row 0 between F12 and Del/PgUp/PgDn
export const TFT_SCREEN_RECT = {
  x: 14.25,
  y: 0,
  width: 2.875,
  height: 1.0,
};

// Vertical status indicator strip (Num / Caps / Scr / Win) between main block and Numpad
export const INDICATOR_STRIP_RECT = {
  x: 15.125,
  y: 1.25,
  width: 1.125,
  height: 3.0,
};

export const REPAIRED_DEFAULT_SLOTS = [2, 42, 48, 61] as const;

export const MONKA_3098_KEYS: KeyDef[] = [
  // Row 0 (y = 0)
  { id: 'esc', label: 'Esc', defaultSlot: 1, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'f1', label: 'F1', defaultSlot: 2, x: 1.5, y: 0, width: 1, height: 1, group: 'func', repairedHint: true },
  { id: 'f2', label: 'F2', defaultSlot: 3, x: 2.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f3', label: 'F3', defaultSlot: 4, x: 3.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f4', label: 'F4', defaultSlot: 5, x: 4.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f5', label: 'F5', defaultSlot: 6, x: 5.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f6', label: 'F6', defaultSlot: 7, x: 6.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f7', label: 'F7', defaultSlot: 8, x: 7.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f8', label: 'F8', defaultSlot: 9, x: 8.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f9', label: 'F9', defaultSlot: 10, x: 10.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f10', label: 'F10', defaultSlot: 11, x: 11.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f11', label: 'F11', defaultSlot: 12, x: 12.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f12', label: 'F12', defaultSlot: 13, x: 13.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'del', label: 'Del', defaultSlot: 119, x: 17.375, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'pgup', label: 'PgUp', defaultSlot: 117, x: 18.375, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'pgdn', label: 'PgDn', defaultSlot: 118, x: 19.375, y: 0, width: 1, height: 1, group: 'mod' },

  // Row 1 (y = 1.25)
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
  { id: 'backspace', label: 'Backspace', defaultSlot: 103, x: 13, y: 1.25, width: 2, height: 1, group: 'mod' },
  // Numpad Row 1
  { id: 'numlock', label: 'Num', defaultSlot: 32, x: 16.375, y: 1.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_div', label: '/', defaultSlot: 33, x: 17.375, y: 1.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_mul', label: '*', defaultSlot: 34, x: 18.375, y: 1.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_sub', label: '-', defaultSlot: 122, x: 19.375, y: 1.25, width: 1, height: 1, group: 'numpad' },

  // Row 2 (y = 2.25)
  { id: 'tab', label: 'Tab', defaultSlot: 37, x: 0, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 38, x: 1.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 39, x: 2.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 40, x: 3.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 41, x: 4.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 42, x: 5.5, y: 2.25, width: 1, height: 1, group: 'alpha', repairedHint: true },
  { id: 'y', label: 'Y', defaultSlot: 43, x: 6.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 44, x: 7.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 45, x: 8.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 46, x: 9.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 47, x: 10.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 48, x: 11.5, y: 2.25, width: 1, height: 1, group: 'alpha', repairedHint: true },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 49, x: 12.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 67, x: 13.5, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  // Numpad Row 2
  { id: 'kp_7', label: '7', defaultSlot: 50, x: 16.375, y: 2.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_8', label: '8', defaultSlot: 51, x: 17.375, y: 2.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_9', label: '9', defaultSlot: 52, x: 18.375, y: 2.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_add', label: '+', defaultSlot: 123, x: 19.375, y: 2.25, width: 1, height: 2, group: 'numpad' },

  // Row 3 (y = 3.25)
  { id: 'caps', label: 'Caps', defaultSlot: 55, x: 0, y: 3.25, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 56, x: 1.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 57, x: 2.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 58, x: 3.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 59, x: 4.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 60, x: 5.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 61, x: 6.75, y: 3.25, width: 1, height: 1, group: 'alpha', repairedHint: true },
  { id: 'j', label: 'J', defaultSlot: 62, x: 7.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 63, x: 8.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 64, x: 9.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 65, x: 10.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 66, x: 11.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 85, x: 12.75, y: 3.25, width: 2.25, height: 1, group: 'mod' },
  // Numpad Row 3
  { id: 'kp_4', label: '4', defaultSlot: 68, x: 16.375, y: 3.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_5', label: '5', defaultSlot: 69, x: 17.375, y: 3.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_6', label: '6', defaultSlot: 70, x: 18.375, y: 3.25, width: 1, height: 1, group: 'numpad' },

  // Row 4 (y = 4.25)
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
  { id: 'up', label: '▲', defaultSlot: 101, x: 14.125, y: 4.25, width: 1, height: 1, group: 'arrow' },
  // Numpad Row 4
  { id: 'kp_1', label: '1', defaultSlot: 86, x: 16.375, y: 4.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_2', label: '2', defaultSlot: 87, x: 17.375, y: 4.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_3', label: '3', defaultSlot: 88, x: 18.375, y: 4.25, width: 1, height: 1, group: 'numpad' },
  { id: 'kp_enter', label: 'Ent', defaultSlot: 106, x: 19.375, y: 4.25, width: 1, height: 2, group: 'numpad' },

  // Row 5 (y = 5.25)
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 91, x: 0, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 92, x: 1.25, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 93, x: 2.5, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 94, x: 3.75, y: 5.25, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 95, x: 10.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 96, x: 11.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'rctrl', label: 'Ctrl', defaultSlot: 98, x: 12.0, y: 5.25, width: 1, height: 1, group: 'mod' },
  { id: 'left', label: '◀', defaultSlot: 99, x: 13.125, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'down', label: '▼', defaultSlot: 100, x: 14.125, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'right', label: '▶', defaultSlot: 102, x: 15.125, y: 5.25, width: 1, height: 1, group: 'arrow' },
  // Numpad Row 5
  { id: 'kp_0', label: '0', defaultSlot: 104, x: 16.375, y: 5.25, width: 2, height: 1, group: 'numpad' },
  { id: 'kp_dot', label: '.', subLabel: 'Del', defaultSlot: 105, x: 18.375, y: 5.25, width: 1, height: 1, group: 'numpad' },
];

export const BUILTIN_LED_MODES: Array<{ id: number; nameVi: string; nameEn: string }> = [
  { id: 0, nameVi: 'Tĩnh', nameEn: 'Static' },
  { id: 1, nameVi: 'Sáng khi bấm', nameEn: 'Single On' },
  { id: 2, nameVi: 'Tắt khi bấm', nameEn: 'Single Off' },
  { id: 3, nameVi: 'Lấp lánh', nameEn: 'Glittering' },
  { id: 4, nameVi: 'Mưa rơi', nameEn: 'Falling' },
  { id: 5, nameVi: 'Đa sắc', nameEn: 'Colourful' },
  { id: 6, nameVi: 'Hô hấp', nameEn: 'Breath' },
  { id: 7, nameVi: 'Quang phổ', nameEn: 'Spectrum' },
  { id: 8, nameVi: 'Lan tỏa', nameEn: 'Outward' },
  { id: 9, nameVi: 'Cuộn sóng', nameEn: 'Scrolling' },
  { id: 10, nameVi: 'Sóng ngang', nameEn: 'Rolling' },
  { id: 11, nameVi: 'Xoay tròn', nameEn: 'Rotating' },
  { id: 12, nameVi: 'Bùng nổ', nameEn: 'Explode' },
  { id: 13, nameVi: 'Tia sáng', nameEn: 'Launch' },
  { id: 14, nameVi: 'Gợn sóng', nameEn: 'Ripples' },
  { id: 15, nameVi: 'Dòng chảy', nameEn: 'Flowing' },
  { id: 16, nameVi: 'Nhịp tim', nameEn: 'Pulsating' },
  { id: 17, nameVi: 'Nghiêng', nameEn: 'Tilt' },
  { id: 18, nameVi: 'Con thoi', nameEn: 'Shuttle' },
  { id: 19, nameVi: 'Tắt LED', nameEn: 'LED Off' },
];

export function resolveKeySlot(key: KeyDef, keyMap: Record<string, number>): number {
  const mapped = keyMap[key.id];
  return typeof mapped === 'number' && mapped >= 1 && mapped <= 126 ? mapped : key.defaultSlot;
}
