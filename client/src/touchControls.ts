// On-screen touch controls for mobile / tablet play.
//
// The game reads input from a global key-tracking Set that listens for
// `keydown` / `keyup` on `window`, keyed by KeyboardEvent.code
// (see entities/Player.ts). So instead of touching any game logic, these
// on-screen buttons simply dispatch synthetic keyboard events with the right
// `code`, and the existing input pipeline picks them up unchanged.

type Codes = string[];

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('touch') === '1') return true; // force-enable for testing
  if (params.get('touch') === '0') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

function press(code: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
}
function release(code: string) {
  window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
}

/** Wire a DOM element so that holding it presses `codes` and releasing frees them. */
function bindHold(el: HTMLElement, codes: Codes) {
  let active = false;
  const down = (e: PointerEvent) => {
    e.preventDefault();
    if (active) return;
    active = true;
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('astro-tc--pressed');
    codes.forEach(press);
  };
  const up = (e: PointerEvent) => {
    e.preventDefault();
    if (!active) return;
    active = false;
    el.classList.remove('astro-tc--pressed');
    codes.forEach(release);
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
  // Safety: if the page is hidden mid-press, release everything.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) up(new PointerEvent('pointercancel'));
  });
}

function styleEl(): HTMLStyleElement {
  const s = document.createElement('style');
  s.textContent = `
    #astro-touch-controls {
      position: fixed; left: 0; right: 0; bottom: 0;
      display: flex; justify-content: space-between; align-items: flex-end;
      padding: 14px 18px calc(14px + env(safe-area-inset-bottom));
      pointer-events: none; z-index: 9999;
      font-family: monospace;
    }
    #astro-touch-controls .astro-tc-zone { pointer-events: auto; }
    .astro-tc-dpad {
      display: grid; gap: 6px;
      grid-template-columns: repeat(3, 56px);
      grid-template-rows: repeat(3, 56px);
    }
    .astro-tc-btn {
      pointer-events: auto;
      display: flex; align-items: center; justify-content: center;
      background: rgba(30,30,46,0.62);
      border: 2px solid rgba(245,166,35,0.55);
      color: #f5a623; font-weight: bold;
      border-radius: 12px;
      user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
      touch-action: none;
      font-size: 18px; line-height: 1;
    }
    .astro-tc-btn.astro-tc--blank {
      background: transparent; border-color: transparent; pointer-events: none;
    }
    .astro-tc-actions {
      display: grid; gap: 12px;
      grid-template-columns: repeat(2, 66px);
      justify-items: center;
    }
    .astro-tc-actions .astro-tc-round {
      width: 66px; height: 66px; border-radius: 50%;
      flex-direction: column; font-size: 13px; gap: 2px;
    }
    .astro-tc-round small { font-size: 9px; color: #cfa; opacity: 0.85; font-weight: normal; }
    .astro-tc--pressed {
      background: rgba(245,166,35,0.85) !important;
      color: #1a1a2e !important;
      transform: scale(0.94);
    }
    /* Tighten the title/instructions on small touch screens to leave room. */
    @media (max-width: 820px), (pointer: coarse) {
      #root h1 { font-size: 20px !important; }
      #root p { font-size: 10px !important; margin-bottom: 8px !important; }
      #root > div { padding: 8px !important; justify-content: flex-start !important; }
    }
  `;
  return s;
}

function btn(label: string, sub: string, codes: Codes, round = false): HTMLElement {
  const b = document.createElement('div');
  b.className = 'astro-tc-btn' + (round ? ' astro-tc-round' : '');
  b.innerHTML = sub ? `${label}<small>${sub}</small>` : label;
  bindHold(b, codes);
  return b;
}

function blank(): HTMLElement {
  const b = document.createElement('div');
  b.className = 'astro-tc-btn astro-tc--blank';
  return b;
}

export function setupTouchControls(): void {
  if (!isTouchDevice()) return;
  if (document.getElementById('astro-touch-controls')) return;

  document.head.appendChild(styleEl());

  const root = document.createElement('div');
  root.id = 'astro-touch-controls';

  // ── Directional pad (8-way; corners fire two codes for diagonals) ──
  const dpad = document.createElement('div');
  dpad.className = 'astro-tc-dpad astro-tc-zone';
  const U = 'ArrowUp', D = 'ArrowDown', L = 'ArrowLeft', R = 'ArrowRight';
  const cells: Array<Codes | null> = [
    [U, L], [U], [U, R],
    [L],    null, [R],
    [D, L], [D], [D, R],
  ];
  const glyphs = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'];
  cells.forEach((codes, i) => {
    dpad.appendChild(codes ? btn(glyphs[i], '', codes) : blank());
  });

  // ── Action buttons ──
  const actions = document.createElement('div');
  actions.className = 'astro-tc-actions astro-tc-zone';
  actions.appendChild(btn('E', 'EAT', ['KeyE'], true));
  actions.appendChild(btn('🐾', 'BARK', ['Space'], true));
  actions.appendChild(btn('👃', 'SNIFF', ['ShiftLeft'], true));
  actions.appendChild(btn('Q', 'INK', ['KeyQ'], true));

  root.appendChild(dpad);
  root.appendChild(actions);
  document.body.appendChild(root);
}
