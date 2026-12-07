import { KeyDef } from './monka3098Layout';

/**
 * Attack Shark X82 Pro HE (Common83_SG9015 · 75% · 83 Keys · Hall Effect).
 * defaultSlot holds the exact RY5088 hardware matrixIndex (0..125) used for
 * both Per-Key RGB (FEA_CMD_SET_USERPIC) and Hall Effect magnetism (FEA_CMD_SET_MULTI_MAGNETISM).
 */
export const X82_BOARD_WIDTH_U = 16.0;
export const X82_BOARD_HEIGHT_U = 6.0;

export const X82_PRO_HE_KEYS: KeyDef[] = [
  // Exact 6x15 RY5088 hardware matrix verified via FEA_CMD_GET_KEYMATRIX (idx = col * 6 + row, 0..89)
  // Row 0 (y = 0) — 15 keys: Esc, F1..F12, Del, Ins
  { id: 'esc', label: 'Esc', defaultSlot: 0, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'f1', label: 'F1', defaultSlot: 6, x: 1.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f2', label: 'F2', defaultSlot: 12, x: 2.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f3', label: 'F3', defaultSlot: 18, x: 3.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f4', label: 'F4', defaultSlot: 24, x: 4.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f5', label: 'F5', defaultSlot: 30, x: 5.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f6', label: 'F6', defaultSlot: 36, x: 6.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f7', label: 'F7', defaultSlot: 42, x: 7.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f8', label: 'F8', defaultSlot: 48, x: 8.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f9', label: 'F9', defaultSlot: 54, x: 10.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f10', label: 'F10', defaultSlot: 60, x: 11.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f11', label: 'F11', defaultSlot: 66, x: 12.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f12', label: 'F12', defaultSlot: 72, x: 13.0, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'del', label: 'Del', defaultSlot: 78, x: 14.0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'ins', label: 'Ins', defaultSlot: 84, x: 15.0, y: 0, width: 1, height: 1, group: 'mod' },

  // Row 1 (y = 1) — 15 keys: `, 1..0, -, =, Backspace, Home
  { id: 'grave', label: '`', subLabel: '~', defaultSlot: 1, x: 0, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '1', label: '1', subLabel: '!', defaultSlot: 7, x: 1, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '2', label: '2', subLabel: '@', defaultSlot: 13, x: 2, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '3', label: '3', subLabel: '#', defaultSlot: 19, x: 3, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '4', label: '4', subLabel: '$', defaultSlot: 25, x: 4, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '5', label: '5', subLabel: '%', defaultSlot: 31, x: 5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '6', label: '6', subLabel: '^', defaultSlot: 37, x: 6, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '7', label: '7', subLabel: '&', defaultSlot: 43, x: 7, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '8', label: '8', subLabel: '*', defaultSlot: 49, x: 8, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '9', label: '9', subLabel: '(', defaultSlot: 55, x: 9, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: '0', label: '0', subLabel: ')', defaultSlot: 61, x: 10, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'minus', label: '-', subLabel: '_', defaultSlot: 67, x: 11, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'equal', label: '=', subLabel: '+', defaultSlot: 73, x: 12, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'backspace', label: 'Backspace', defaultSlot: 79, x: 13, y: 1, width: 2, height: 1, group: 'mod' },
  { id: 'home', label: 'Home', defaultSlot: 85, x: 15, y: 1, width: 1, height: 1, group: 'mod' },

  // Row 2 (y = 2) — 15 keys: Tab, Q..P, [, ], \, PgUp
  { id: 'tab', label: 'Tab', defaultSlot: 2, x: 0, y: 2, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 8, x: 1.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 14, x: 2.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 20, x: 3.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 26, x: 4.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 32, x: 5.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'y', label: 'Y', defaultSlot: 38, x: 6.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 44, x: 7.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 50, x: 8.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 56, x: 9.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 62, x: 10.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 68, x: 11.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 74, x: 12.5, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 80, x: 13.5, y: 2, width: 1.5, height: 1, group: 'mod' },
  { id: 'pgup', label: 'PgUp', defaultSlot: 86, x: 15, y: 2, width: 1, height: 1, group: 'mod' },

  // Row 3 (y = 3) — 14 keys: Caps, A..L, ;, ', Enter, PgDn
  { id: 'caps', label: 'Caps', defaultSlot: 3, x: 0, y: 3, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 9, x: 1.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 15, x: 2.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 21, x: 3.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 27, x: 4.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 33, x: 5.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 39, x: 6.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'j', label: 'J', defaultSlot: 45, x: 7.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 51, x: 8.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 57, x: 9.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 63, x: 10.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 69, x: 11.75, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 81, x: 12.75, y: 3, width: 2.25, height: 1, group: 'mod' },
  { id: 'pgdn', label: 'PgDn', defaultSlot: 87, x: 15, y: 3, width: 1, height: 1, group: 'mod' },

  // Row 4 (y = 4) — 14 keys: LShift, Z..M, ,, ., /, RShift, Up, End
  { id: 'lshift', label: 'Shift', defaultSlot: 4, x: 0, y: 4, width: 2.25, height: 1, group: 'mod' },
  { id: 'z', label: 'Z', defaultSlot: 16, x: 2.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'x', label: 'X', defaultSlot: 22, x: 3.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'c', label: 'C', defaultSlot: 28, x: 4.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'v', label: 'V', defaultSlot: 34, x: 5.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'b', label: 'B', defaultSlot: 40, x: 6.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'n', label: 'N', defaultSlot: 46, x: 7.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'm', label: 'M', defaultSlot: 52, x: 8.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'comma', label: ',', subLabel: '<', defaultSlot: 58, x: 9.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'period', label: '.', subLabel: '>', defaultSlot: 64, x: 10.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'slash', label: '/', subLabel: '?', defaultSlot: 70, x: 11.25, y: 4, width: 1, height: 1, group: 'alpha' },
  { id: 'rshift', label: 'Shift', defaultSlot: 76, x: 12.25, y: 4, width: 1.75, height: 1, group: 'mod' },
  { id: 'up', label: '▲', defaultSlot: 82, x: 14.0, y: 4, width: 1, height: 1, group: 'arrow' },
  { id: 'end', label: 'End', defaultSlot: 88, x: 15.0, y: 4, width: 1, height: 1, group: 'mod' },

  // Row 5 (y = 5) — 10 keys: LCtrl, Win, LAlt, Space, RAlt, Fn, RCtrl, Left, Down, Right
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 5, x: 0, y: 5, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 11, x: 1.25, y: 5, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 17, x: 2.5, y: 5, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 41, x: 3.75, y: 5, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 59, x: 10.0, y: 5, width: 1, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 65, x: 11.0, y: 5, width: 1, height: 1, group: 'mod' },
  { id: 'rctrl', label: 'Ctrl', defaultSlot: 71, x: 12.0, y: 5, width: 1, height: 1, group: 'mod' },
  { id: 'left', label: '◀', defaultSlot: 77, x: 13.0, y: 5, width: 1, height: 1, group: 'arrow' },
  { id: 'down', label: '▼', defaultSlot: 83, x: 14.0, y: 5, width: 1, height: 1, group: 'arrow' },
  { id: 'right', label: '▶', defaultSlot: 89, x: 15.0, y: 5, width: 1, height: 1, group: 'arrow' },
];

export const X82_BUILTIN_LED_MODES: Array<{ id: number; nameVi: string; nameEn: string }> = [
  { id: 0, nameVi: 'Tắt LED', nameEn: 'Light Off' },
  { id: 1, nameVi: 'Sáng tĩnh', nameEn: 'Always On' },
  { id: 2, nameVi: 'Hô hấp', nameEn: 'Breath' },
  { id: 3, nameVi: 'Neon cầu vồng', nameEn: 'Neon' },
  { id: 4, nameVi: 'Sóng ánh sáng', nameEn: 'Wave' },
  { id: 5, nameVi: 'Gợn sóng khi bấm', nameEn: 'Ripple' },
  { id: 6, nameVi: 'Giọt mưa', nameEn: 'Raindrop' },
  { id: 7, nameVi: 'Rắn chạy', nameEn: 'Snake' },
  { id: 8, nameVi: 'Sáng khi bấm', nameEn: 'Press Action' },
  { id: 9, nameVi: 'Hội tụ', nameEn: 'Converge' },
  { id: 10, nameVi: 'Sóng hình Sin', nameEn: 'Sine Wave' },
  { id: 11, nameVi: 'Kính vạn hoa', nameEn: 'Kaleidoscope' },
  { id: 12, nameVi: 'Sóng tuyến tính', nameEn: 'Line Wave' },
  { id: 14, nameVi: 'Tia Laser', nameEn: 'Laser' },
  { id: 15, nameVi: 'Sóng tròn', nameEn: 'Circle Wave' },
  { id: 16, nameVi: 'Chói lóa', nameEn: 'Dazzling' },
  { id: 17, nameVi: 'Mưa rơi', nameEn: 'Rain Down' },
  { id: 18, nameVi: 'Sao băng', nameEn: 'Meteor' },
  { id: 19, nameVi: 'Tắt khi bấm', nameEn: 'Press Action Off' },
];
