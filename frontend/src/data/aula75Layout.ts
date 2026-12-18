import { KeyDef } from './monka3098Layout';

// Exact 80-key 75% Gasket ANSI layout for Aula F75 Series (F75, F75 Pro, F75 Max)
// and Aula S75 Series (S75, S75 Pro).
// Dimensions: 16.0U x 6.25U, 0 overlaps.
export const AULA_75_BOARD_WIDTH_U = 16.0;
export const AULA_75_BOARD_HEIGHT_U = 6.25;

// Top-right Rotary Knob & optional 1.14" TFT Screen regions (0 overlap with F12 at x=12.75..13.75)
export const AULA_75_KNOB_RECT = { x: 15.0, y: 0, width: 1.0, height: 1.0 };
export const AULA_75_TFT_RECT = { x: 13.85, y: 0, width: 1.1, height: 1.0 };
export const AULA_75_TFT_KNOB_RECT = { x: 15.05, y: 0, width: 0.95, height: 1.0 };

export const AULA_F75_KEYS: KeyDef[] = [
  // Row 0 (y = 0): 13 keys (Esc + F1..F12; top-right holds Rotary Knob / TFT + Knob)
  { id: 'esc', label: 'Esc', defaultSlot: 0, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: 'f1', label: 'F1', defaultSlot: 1, x: 1.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f2', label: 'F2', defaultSlot: 2, x: 2.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f3', label: 'F3', defaultSlot: 3, x: 3.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f4', label: 'F4', defaultSlot: 4, x: 4.25, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f5', label: 'F5', defaultSlot: 5, x: 5.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f6', label: 'F6', defaultSlot: 6, x: 6.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f7', label: 'F7', defaultSlot: 7, x: 7.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f8', label: 'F8', defaultSlot: 8, x: 8.5, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f9', label: 'F9', defaultSlot: 9, x: 9.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f10', label: 'F10', defaultSlot: 10, x: 10.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f11', label: 'F11', defaultSlot: 11, x: 11.75, y: 0, width: 1, height: 1, group: 'func' },
  { id: 'f12', label: 'F12', defaultSlot: 12, x: 12.75, y: 0, width: 1, height: 1, group: 'func' },

  // Row 1 (y = 1.25): 15 keys
  { id: 'grave', label: '`', subLabel: '~', defaultSlot: 18, x: 0, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '1', label: '1', subLabel: '!', defaultSlot: 19, x: 1, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '2', label: '2', subLabel: '@', defaultSlot: 20, x: 2, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '3', label: '3', subLabel: '#', defaultSlot: 21, x: 3, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '4', label: '4', subLabel: '$', defaultSlot: 22, x: 4, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '5', label: '5', subLabel: '%', defaultSlot: 23, x: 5, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '6', label: '6', subLabel: '^', defaultSlot: 24, x: 6, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '7', label: '7', subLabel: '&', defaultSlot: 25, x: 7, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '8', label: '8', subLabel: '*', defaultSlot: 26, x: 8, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '9', label: '9', subLabel: '(', defaultSlot: 27, x: 9, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: '0', label: '0', subLabel: ')', defaultSlot: 28, x: 10, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'minus', label: '-', subLabel: '_', defaultSlot: 29, x: 11, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'equal', label: '=', subLabel: '+', defaultSlot: 30, x: 12, y: 1.25, width: 1, height: 1, group: 'alpha' },
  { id: 'backspace', label: 'Bksp', defaultSlot: 31, x: 13, y: 1.25, width: 2, height: 1, group: 'mod' },
  { id: 'del', label: 'Del', defaultSlot: 32, x: 15.0, y: 1.25, width: 1, height: 1, group: 'mod' },

  // Row 2 (y = 2.25): 15 keys
  { id: 'tab', label: 'Tab', defaultSlot: 36, x: 0, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 37, x: 1.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 38, x: 2.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 39, x: 3.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 40, x: 4.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 41, x: 5.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'y', label: 'Y', defaultSlot: 42, x: 6.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 43, x: 7.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 44, x: 8.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 45, x: 9.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 46, x: 10.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 47, x: 11.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 48, x: 12.5, y: 2.25, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 49, x: 13.5, y: 2.25, width: 1.5, height: 1, group: 'mod' },
  { id: 'pgup', label: 'PgUp', defaultSlot: 50, x: 15.0, y: 2.25, width: 1, height: 1, group: 'mod' },

  // Row 3 (y = 3.25): 14 keys
  { id: 'caps', label: 'Caps', defaultSlot: 54, x: 0, y: 3.25, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 55, x: 1.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 56, x: 2.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 57, x: 3.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 58, x: 4.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 59, x: 5.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 60, x: 6.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'j', label: 'J', defaultSlot: 61, x: 7.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 62, x: 8.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 63, x: 9.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 64, x: 10.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 65, x: 11.75, y: 3.25, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 66, x: 12.75, y: 3.25, width: 2.25, height: 1, group: 'mod' },
  { id: 'pgdn', label: 'PgDn', defaultSlot: 68, x: 15.0, y: 3.25, width: 1, height: 1, group: 'mod' },

  // Row 4 (y = 4.25): 14 keys
  { id: 'lshift', label: 'Shift', defaultSlot: 72, x: 0, y: 4.25, width: 2.25, height: 1, group: 'mod' },
  { id: 'z', label: 'Z', defaultSlot: 73, x: 2.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'x', label: 'X', defaultSlot: 74, x: 3.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'c', label: 'C', defaultSlot: 75, x: 4.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'v', label: 'V', defaultSlot: 76, x: 5.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'b', label: 'B', defaultSlot: 77, x: 6.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'n', label: 'N', defaultSlot: 78, x: 7.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'm', label: 'M', defaultSlot: 79, x: 8.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'comma', label: ',', subLabel: '<', defaultSlot: 80, x: 9.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'period', label: '.', subLabel: '>', defaultSlot: 81, x: 10.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'slash', label: '/', subLabel: '?', defaultSlot: 82, x: 11.25, y: 4.25, width: 1, height: 1, group: 'alpha' },
  { id: 'rshift', label: 'Shift', defaultSlot: 83, x: 12.25, y: 4.25, width: 1.75, height: 1, group: 'mod' },
  { id: 'up', label: '▲', defaultSlot: 84, x: 14.0, y: 4.25, width: 1, height: 1, group: 'arrow' },
  { id: 'end', label: 'End', defaultSlot: 86, x: 15.0, y: 4.25, width: 1, height: 1, group: 'mod' },

  // Row 5 (y = 5.25): 9 keys (exploded arrow cluster)
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 90, x: 0, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 91, x: 1.25, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 92, x: 2.5, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 95, x: 3.75, y: 5.25, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 98, x: 10.0, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 99, x: 11.25, y: 5.25, width: 1.25, height: 1, group: 'mod' },
  { id: 'left', label: '◀', defaultSlot: 101, x: 13.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'down', label: '▼', defaultSlot: 102, x: 14.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
  { id: 'right', label: '▶', defaultSlot: 103, x: 15.0, y: 5.25, width: 1, height: 1, group: 'arrow' },
];
