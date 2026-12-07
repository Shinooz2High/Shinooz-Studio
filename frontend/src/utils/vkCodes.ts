/** Windows Virtual-Key (VK) code mappings for Monka 3098 Pro v2 keys & browser KeyboardEvent.code. */

export const KEY_ID_TO_VK: Record<string, number> = {
  esc: 0x1b,
  f1: 0x70, f2: 0x71, f3: 0x72, f4: 0x73, f5: 0x74, f6: 0x75,
  f7: 0x76, f8: 0x77, f9: 0x78, f10: 0x79, f11: 0x7a, f12: 0x7b,
  del: 0x2e, pgup: 0x21, pgdn: 0x22,
  grave: 0xc0,
  '1': 0x31, '2': 0x32, '3': 0x33, '4': 0x34, '5': 0x35,
  '6': 0x36, '7': 0x37, '8': 0x38, '9': 0x39, '0': 0x30,
  minus: 0xbd, equal: 0xbb, backspace: 0x08,
  numlock: 0x90, kp_div: 0x6f, kp_mul: 0x6a, kp_sub: 0x6d,
  tab: 0x09,
  q: 0x51, w: 0x57, e: 0x45, r: 0x52, t: 0x54, y: 0x59, u: 0x55, i: 0x49, o: 0x4f, p: 0x50,
  lbracket: 0xdb, rbracket: 0xdd, backslash: 0xdc,
  kp_7: 0x67, kp_8: 0x68, kp_9: 0x69, kp_add: 0x6b,
  caps: 0x14,
  a: 0x41, s: 0x53, d: 0x44, f: 0x46, g: 0x47, h: 0x48, j: 0x4a, k: 0x4b, l: 0x4c,
  semicolon: 0xba, quote: 0xde, enter: 0x0d,
  kp_4: 0x64, kp_5: 0x65, kp_6: 0x66,
  lshift: 0xa0,
  z: 0x5a, x: 0x58, c: 0x43, v: 0x56, b: 0x42, n: 0x4e, m: 0x4d,
  comma: 0xbc, period: 0xbe, slash: 0xbf, rshift: 0xa1,
  up: 0x26,
  kp_1: 0x61, kp_2: 0x62, kp_3: 0x63, kp_enter: 0x0d,
  lctrl: 0xa2, win: 0x5b, lalt: 0xa4, space: 0x20, ralt: 0xa5, rctrl: 0xa3,
  left: 0x25, down: 0x28, right: 0x27,
  kp_0: 0x60, kp_dot: 0x6e,
};

const CODE_TO_VK_LABEL: Record<string, [number, string]> = {
  Escape: [0x1b, 'Esc'],
  F1: [0x70, 'F1'], F2: [0x71, 'F2'], F3: [0x72, 'F3'], F4: [0x73, 'F4'],
  F5: [0x74, 'F5'], F6: [0x75, 'F6'], F7: [0x76, 'F7'], F8: [0x77, 'F8'],
  F9: [0x78, 'F9'], F10: [0x79, 'F10'], F11: [0x7a, 'F11'], F12: [0x7b, 'F12'],
  Backquote: [0xc0, '`'],
  Digit1: [0x31, '1'], Digit2: [0x32, '2'], Digit3: [0x33, '3'], Digit4: [0x34, '4'], Digit5: [0x35, '5'],
  Digit6: [0x36, '6'], Digit7: [0x37, '7'], Digit8: [0x38, '8'], Digit9: [0x39, '9'], Digit0: [0x30, '0'],
  Minus: [0xbd, '-'], Equal: [0xbb, '='], Backspace: [0x08, 'Backspace'],
  Tab: [0x09, 'Tab'],
  KeyQ: [0x51, 'Q'], KeyW: [0x57, 'W'], KeyE: [0x45, 'E'], KeyR: [0x52, 'R'], KeyT: [0x54, 'T'],
  KeyY: [0x59, 'Y'], KeyU: [0x55, 'U'], KeyI: [0x49, 'I'], KeyO: [0x4f, 'O'], KeyP: [0x50, 'P'],
  BracketLeft: [0xdb, '['], BracketRight: [0xdd, ']'], Backslash: [0xdc, '\\'],
  CapsLock: [0x14, 'Caps'],
  KeyA: [0x41, 'A'], KeyS: [0x53, 'S'], KeyD: [0x44, 'D'], KeyF: [0x46, 'F'], KeyG: [0x47, 'G'],
  KeyH: [0x48, 'H'], KeyJ: [0x4a, 'J'], KeyK: [0x4b, 'K'], KeyL: [0x4c, 'L'],
  Semicolon: [0xba, ';'], Quote: [0xde, "'"], Enter: [0x0d, 'Enter'],
  ShiftLeft: [0xa0, 'LShift'], ShiftRight: [0xa1, 'RShift'],
  KeyZ: [0x5a, 'Z'], KeyX: [0x58, 'X'], KeyC: [0x43, 'C'], KeyV: [0x56, 'V'], KeyB: [0x42, 'B'],
  KeyN: [0x4e, 'N'], KeyM: [0x4d, 'M'],
  Comma: [0xbc, ','], Period: [0xbe, '.'], Slash: [0xbf, '/'],
  ControlLeft: [0xa2, 'LCtrl'], ControlRight: [0xa3, 'RCtrl'],
  MetaLeft: [0x5b, 'LWin'], MetaRight: [0x5c, 'RWin'],
  AltLeft: [0xa4, 'LAlt'], AltRight: [0xa5, 'RAlt'],
  Space: [0x20, 'Space'],
  Insert: [0x2d, 'Ins'], Delete: [0x2e, 'Del'], Home: [0x24, 'Home'], End: [0x23, 'End'],
  PageUp: [0x21, 'PgUp'], PageDown: [0x22, 'PgDn'],
  ArrowUp: [0x26, '▲'], ArrowDown: [0x28, '▼'], ArrowLeft: [0x25, '◀'], ArrowRight: [0x27, '▶'],
  NumLock: [0x90, 'Num'], NumpadDivide: [0x6f, 'Num /'], NumpadMultiply: [0x6a, 'Num *'],
  NumpadSubtract: [0x6d, 'Num -'], NumpadAdd: [0x6b, 'Num +'], NumpadEnter: [0x0d, 'Num Ent'],
  NumpadDecimal: [0x6e, 'Num .'],
  Numpad0: [0x60, 'Num 0'], Numpad1: [0x61, 'Num 1'], Numpad2: [0x62, 'Num 2'], Numpad3: [0x63, 'Num 3'],
  Numpad4: [0x64, 'Num 4'], Numpad5: [0x65, 'Num 5'], Numpad6: [0x66, 'Num 6'], Numpad7: [0x67, 'Num 7'],
  Numpad8: [0x68, 'Num 8'], Numpad9: [0x69, 'Num 9'],
};

export function keyboardEventToVk(e: KeyboardEvent): { vk: number; label: string } | null {
  const mapped = CODE_TO_VK_LABEL[e.code];
  if (mapped) {
    return { vk: mapped[0], label: mapped[1] };
  }
  const code = e.keyCode || e.which;
  if (code >= 1 && code <= 254) {
    const label = e.key && e.key.length <= 12 ? e.key.toUpperCase() : `VK_${code}`;
    return { vk: code, label };
  }
  return null;
}
