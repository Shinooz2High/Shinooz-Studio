import { KeyDef } from './monka3098Layout';

// Exact 68-key 65% ANSI Hall Effect layout for ATK RS6 / RS6 Air (VID 0x373B, PID 0x11D0).
// `defaultSlot` is the verified hardware 5x15 matrix index (row * 15 + col, 0..74)
// captured from ATK HUB (`07 42 <row> <col> <count> <R G B>...`).
// Dimensions: 16.0U x 5.0U, 0 overlaps.
export const ATK_RS6_BOARD_WIDTH_U = 16.0;
export const ATK_RS6_BOARD_HEIGHT_U = 5.0;

export const ATK_RS6_KEYS: KeyDef[] = [
  // Row 0 (y = 0): 15 keys -> matrix 0..14 (Esc=0 verified)
  { id: 'esc', label: 'Esc', defaultSlot: 0, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: '1', label: '1', subLabel: '!', defaultSlot: 1, x: 1, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '2', label: '2', subLabel: '@', defaultSlot: 2, x: 2, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '3', label: '3', subLabel: '#', defaultSlot: 3, x: 3, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '4', label: '4', subLabel: '$', defaultSlot: 4, x: 4, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '5', label: '5', subLabel: '%', defaultSlot: 5, x: 5, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '6', label: '6', subLabel: '^', defaultSlot: 6, x: 6, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '7', label: '7', subLabel: '&', defaultSlot: 7, x: 7, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '8', label: '8', subLabel: '*', defaultSlot: 8, x: 8, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '9', label: '9', subLabel: '(', defaultSlot: 9, x: 9, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '0', label: '0', subLabel: ')', defaultSlot: 10, x: 10, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'minus', label: '-', subLabel: '_', defaultSlot: 11, x: 11, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'equal', label: '=', subLabel: '+', defaultSlot: 12, x: 12, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'backspace', label: 'Bksp', defaultSlot: 13, x: 13, y: 0, width: 2, height: 1, group: 'mod' },
  { id: 'home', label: 'Home', defaultSlot: 14, x: 15, y: 0, width: 1, height: 1, group: 'mod' },

  // Row 1 (y = 1): 15 keys -> matrix 15..29 (W=17 verified)
  { id: 'tab', label: 'Tab', defaultSlot: 15, x: 0, y: 1, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 16, x: 1.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 17, x: 2.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 18, x: 3.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 19, x: 4.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 20, x: 5.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'y', label: 'Y', defaultSlot: 21, x: 6.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 22, x: 7.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 23, x: 8.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 24, x: 9.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 25, x: 10.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 26, x: 11.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 27, x: 12.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 28, x: 13.5, y: 1, width: 1.5, height: 1, group: 'mod' },
  { id: 'pgup', label: 'PgUp', defaultSlot: 29, x: 15, y: 1, width: 1, height: 1, group: 'mod' },

  // Row 2 (y = 2): 14 keys -> matrix 30..44 (Caps=30 verified)
  { id: 'caps', label: 'Caps', defaultSlot: 30, x: 0, y: 2, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 31, x: 1.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 32, x: 2.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 33, x: 3.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 34, x: 4.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 35, x: 5.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 36, x: 6.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'j', label: 'J', defaultSlot: 37, x: 7.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 38, x: 8.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 39, x: 9.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 40, x: 10.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 41, x: 11.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 43, x: 12.75, y: 2, width: 2.25, height: 1, group: 'mod' },
  { id: 'pgdn', label: 'PgDn', defaultSlot: 44, x: 15, y: 2, width: 1, height: 1, group: 'mod' },

  // Row 3 (y = 3): 14 keys -> matrix 45..59
  { id: 'lshift', label: 'Shift', defaultSlot: 45, x: 0, y: 3, width: 2.25, height: 1, group: 'mod' },
  { id: 'z', label: 'Z', defaultSlot: 46, x: 2.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'x', label: 'X', defaultSlot: 47, x: 3.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'c', label: 'C', defaultSlot: 48, x: 4.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'v', label: 'V', defaultSlot: 49, x: 5.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'b', label: 'B', defaultSlot: 50, x: 6.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'n', label: 'N', defaultSlot: 51, x: 7.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'm', label: 'M', defaultSlot: 52, x: 8.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'comma', label: ',', subLabel: '<', defaultSlot: 53, x: 9.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'period', label: '.', subLabel: '>', defaultSlot: 54, x: 10.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'slash', label: '/', subLabel: '?', defaultSlot: 55, x: 11.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'rshift', label: 'Shift', defaultSlot: 57, x: 12.25, y: 3, width: 1.75, height: 1, group: 'mod' },
  { id: 'up', label: '▲', defaultSlot: 58, x: 14, y: 3, width: 1, height: 1, group: 'arrow' },
  { id: 'end', label: 'End', defaultSlot: 59, x: 15, y: 3, width: 1, height: 1, group: 'mod' },

  // Row 4 (y = 4): 10 keys -> matrix 60..74 (LAlt=62 verified)
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 60, x: 0, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 61, x: 1.25, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 62, x: 2.5, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 65, x: 3.75, y: 4, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 69, x: 10, y: 4, width: 1, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 70, x: 11, y: 4, width: 1, height: 1, group: 'mod' },
  { id: 'rctrl', label: 'Ctrl', defaultSlot: 71, x: 12, y: 4, width: 1, height: 1, group: 'mod' },
  { id: 'left', label: '◀', defaultSlot: 72, x: 13, y: 4, width: 1, height: 1, group: 'arrow' },
  { id: 'down', label: '▼', defaultSlot: 73, x: 14, y: 4, width: 1, height: 1, group: 'arrow' },
  { id: 'right', label: '▶', defaultSlot: 74, x: 15, y: 4, width: 1, height: 1, group: 'arrow' },
];
