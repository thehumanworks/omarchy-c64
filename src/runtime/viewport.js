// Safari can pan the visual viewport while the layout viewport (and WebGL
// camera) stay put. Other browsers resize the layout itself. Use a temporary
// close-up of the focused app, leaving the study's projection intact.
const coarse = matchMedia('(pointer: coarse)');
export function touchMode() {
  return coarse.matches;
}

function fitInput(glass, field, viewport, height) {
  glass.dataset.editing = field.closest('.window')?.dataset.app ?? 'launcher';
  glass.style.setProperty('--visible-h', `${height}px`);
  glass.style.setProperty('--visible-w', `${viewport?.width ?? innerWidth}px`);
  glass.style.setProperty('--visible-y', `${viewport?.offsetTop ?? 0}px`);
  glass.style.setProperty('--visible-x', `${viewport?.offsetLeft ?? 0}px`);
}

function restore(glass, rotated, obscured) {
  // Android's Back action can hide the IME without blurring the textarea.
  // Let the next tap open it again, and reset the Ctrl latch and icon.
  if (!rotated && obscured < 80 && glass.dataset.editing === 'terminal') {
    glass.querySelector('.xterm-helper-textarea:focus')?.blur();
  }
  delete glass.dataset.editing;
}

export function followKeyboard(glass) {
  const viewport = window.visualViewport;
  let baseline = { width: innerWidth, height: innerHeight };
  let frame = 0;
  function update() {
    frame = 0;
    const field = document.activeElement;
    const writing = field?.matches('input, textarea') && glass.contains(field);
    const rotated = innerWidth !== baseline.width;
    if (!writing || rotated) {
      baseline = { width: innerWidth, height: innerHeight };
    }
    const height = viewport?.height ?? innerHeight;
    const obscured = Math.max(innerHeight, baseline.height) - height;
    // Ignore the URL bar opening and voluntary pinch zoom.
    if (touchMode() && writing && obscured >= 80 && !(viewport?.scale > 1.05)) {
      return fitInput(glass, field, viewport, height);
    }
    restore(glass, rotated, obscured);
  }
  function queue() {
    frame ||= requestAnimationFrame(update);
  }
  for (const event of ['resize', 'scroll']) {
    viewport?.addEventListener(event, queue);
    window.addEventListener(event, queue);
  }
  document.addEventListener('focusin', queue);
  document.addEventListener('focusout', queue);
  coarse.addEventListener('change', queue);
}
