import { KeyDef } from './monka3098Layout';

// Exact 61-key 60% ANSI Hall Effect layout for Aula WIN 60 HE / Pro / Max / SE.
// `defaultSlot` is the exact hardware 6x22 matrix index (row * 22 + col, 22..122).
// Dimensions: 15.0U x 5.0U, 0 overlaps.
export const AULA_WIN60_BOARD_WIDTH_U = 15.0;
export const AULA_WIN60_BOARD_HEIGHT_U = 5.0;

export const AULA_WIN60_HE_KEYS: KeyDef[] = [
  // Row 0 (y = 0): 14 keys (matrix 22..36)
  { id: 'esc', label: 'Esc', defaultSlot: 22, x: 0, y: 0, width: 1, height: 1, group: 'mod' },
  { id: '1', label: '1', subLabel: '!', defaultSlot: 23, x: 1, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '2', label: '2', subLabel: '@', defaultSlot: 24, x: 2, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '3', label: '3', subLabel: '#', defaultSlot: 25, x: 3, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '4', label: '4', subLabel: '$', defaultSlot: 26, x: 4, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '5', label: '5', subLabel: '%', defaultSlot: 27, x: 5, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '6', label: '6', subLabel: '^', defaultSlot: 28, x: 6, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '7', label: '7', subLabel: '&', defaultSlot: 29, x: 7, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '8', label: '8', subLabel: '*', defaultSlot: 30, x: 8, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '9', label: '9', subLabel: '(', defaultSlot: 31, x: 9, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: '0', label: '0', subLabel: ')', defaultSlot: 32, x: 10, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'minus', label: '-', subLabel: '_', defaultSlot: 33, x: 11, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'equal', label: '=', subLabel: '+', defaultSlot: 34, x: 12, y: 0, width: 1, height: 1, group: 'alpha' },
  { id: 'backspace', label: 'Bksp', defaultSlot: 36, x: 13, y: 0, width: 2, height: 1, group: 'mod' },

  // Row 1 (y = 1): 14 keys (matrix 44..58)
  { id: 'tab', label: 'Tab', defaultSlot: 44, x: 0, y: 1, width: 1.5, height: 1, group: 'mod' },
  { id: 'q', label: 'Q', defaultSlot: 45, x: 1.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'w', label: 'W', defaultSlot: 46, x: 2.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'e', label: 'E', defaultSlot: 47, x: 3.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'r', label: 'R', defaultSlot: 48, x: 4.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 't', label: 'T', defaultSlot: 49, x: 5.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'y', label: 'Y', defaultSlot: 50, x: 6.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'u', label: 'U', defaultSlot: 51, x: 7.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'i', label: 'I', defaultSlot: 52, x: 8.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'o', label: 'O', defaultSlot: 53, x: 9.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'p', label: 'P', defaultSlot: 54, x: 10.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'lbracket', label: '[', subLabel: '{', defaultSlot: 55, x: 11.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'rbracket', label: ']', subLabel: '}', defaultSlot: 56, x: 12.5, y: 1, width: 1, height: 1, group: 'alpha' },
  { id: 'backslash', label: '\\', subLabel: '|', defaultSlot: 58, x: 13.5, y: 1, width: 1.5, height: 1, group: 'mod' },

  // Row 2 (y = 2): 13 keys (matrix 66..80)
  { id: 'caps', label: 'Caps', defaultSlot: 66, x: 0, y: 2, width: 1.75, height: 1, group: 'mod' },
  { id: 'a', label: 'A', defaultSlot: 68, x: 1.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 's', label: 'S', defaultSlot: 69, x: 2.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'd', label: 'D', defaultSlot: 70, x: 3.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'f', label: 'F', defaultSlot: 71, x: 4.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'g', label: 'G', defaultSlot: 72, x: 5.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'h', label: 'H', defaultSlot: 73, x: 6.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'j', label: 'J', defaultSlot: 74, x: 7.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'k', label: 'K', defaultSlot: 75, x: 8.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'l', label: 'L', defaultSlot: 76, x: 9.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'semicolon', label: ';', subLabel: ':', defaultSlot: 77, x: 10.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'quote', label: "'", subLabel: '"', defaultSlot: 78, x: 11.75, y: 2, width: 1, height: 1, group: 'alpha' },
  { id: 'enter', label: 'Enter', defaultSlot: 80, x: 12.75, y: 2, width: 2.25, height: 1, group: 'mod' },

  // Row 3 (y = 3): 12 keys (matrix 88..100)
  { id: 'lshift', label: 'Shift', defaultSlot: 88, x: 0, y: 3, width: 2.25, height: 1, group: 'mod' },
  { id: 'z', label: 'Z', defaultSlot: 90, x: 2.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'x', label: 'X', defaultSlot: 91, x: 3.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'c', label: 'C', defaultSlot: 92, x: 4.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'v', label: 'V', defaultSlot: 93, x: 5.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'b', label: 'B', defaultSlot: 94, x: 6.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'n', label: 'N', defaultSlot: 95, x: 7.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'm', label: 'M', defaultSlot: 96, x: 8.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'comma', label: ',', subLabel: '<', defaultSlot: 97, x: 9.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'period', label: '.', subLabel: '>', defaultSlot: 98, x: 10.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'slash', label: '/', subLabel: '?', defaultSlot: 99, x: 11.25, y: 3, width: 1, height: 1, group: 'alpha' },
  { id: 'rshift', label: 'Shift', defaultSlot: 100, x: 12.25, y: 3, width: 2.75, height: 1, group: 'mod' },

  // Row 4 (y = 4): 8 keys (matrix 110..122)
  { id: 'lctrl', label: 'Ctrl', defaultSlot: 110, x: 0, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'win', label: 'Win', defaultSlot: 111, x: 1.25, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'lalt', label: 'Alt', defaultSlot: 112, x: 2.5, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'space', label: 'Space', defaultSlot: 116, x: 3.75, y: 4, width: 6.25, height: 1, group: 'mod' },
  { id: 'ralt', label: 'Alt', defaultSlot: 119, x: 10.0, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'menu', label: 'Menu', defaultSlot: 120, x: 11.25, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'rctrl', label: 'Ctrl', defaultSlot: 121, x: 12.5, y: 4, width: 1.25, height: 1, group: 'mod' },
  { id: 'fn', label: 'Fn', defaultSlot: 122, x: 13.75, y: 4, width: 1.25, height: 1, group: 'mod' },
];
