import { verticalScreen } from './study-camera.js';
import { railcar } from './railcar.js';

const smooth = (t) => {
  const x = Math.max(0, Math.min(t, 1));
  return x * x * (3 - 2 * x);
};

// The nose passes behind the right bezel at 3.7s. Both elevations run
// from one elapsed time, including through rotation or a lost context.
export function crossing(t, portrait) {
  const length = portrait ? 0.576 : 0.288;
  const stop = portrait ? 0.64 : 0.59;
  const seconds = Math.max(0, Math.min(t, 6) - 0.45);
  const distance = seconds < 1.5 ? (seconds * seconds) / 3 : seconds - 0.75;
  const nose =
    stop + (distance * (1 - stop)) / 2.5 + Math.max(0, distance - 2.5) * (portrait ? 0.22 : 0);
  return { nose, length, travel: 1 - smooth((t - 1.1) / 3.05) };
}

function stub(hardware) {
  const ticket = document.createElement('button');
  ticket.className = 'ticket';
  ticket.innerHTML = `<span aria-hidden="true"><svg viewBox="0 0 48 44" fill="currentColor">
  <path d="M12 1H36Q41 1 41 7V29Q41 34 35 34H13Q7 34 7 29V7Q7 1 12 1M17 5V7H31V5M11 10V22H22V10M26 10V22H37V10M12 27V30H17V27M31 27V30H36V27M13 35H35L42 43H36L34 41H14L12 43H6M16 39H32L30 37H18" fill-rule="evenodd"/></svg>
  <b>17:02</b><i>SETO LINE</i>
  <svg class="stamp" viewBox="0 0 16 36" fill="none" stroke="currentColor" stroke-width="1.45">
  <path d="M4 1v9l-2 6m2-7h6v7M4 6h11M9 1v5M2 20l2 3m-3 4h3v5l-3 3m3-3q2 3 6 3h6M5 23h11m-9-3 2 3m5-3-2 3M10 23l-1 3m-2 0h7v6H7zM7 28h7M7 30h7"/>
  </svg></span>`;
  hardware.append(ticket);
  return ticket;
}

export function railway({ glass, hardware }, state, reduced, refresh) {
  const vertical = matchMedia(verticalScreen);
  const ticket = stub(hardware);
  const local = railcar(true);
  local.className = 'train';
  local.setAttribute('aria-hidden', 'true');
  local.title = 'Ride the 17:02 train';
  glass.append(local);
  let start = 0,
    away = false,
    returnFrom = 1,
    stop,
    onDeparture;
  let travel = 1;
  function label() {
    ticket.title = away ? 'Return to the desk' : 'Ride the 17:02 train';
    ticket.setAttribute('aria-label', ticket.title);
    ticket.setAttribute('aria-pressed', away);
  }
  function change(wide, instant = false) {
    stop?.();
    stop = wide ? onDeparture?.() : null;
    away = wide;
    glass.classList.toggle('excursion', away);
    returnFrom = travel;
    start = instant || reduced.matches ? 0 : performance.now();
    label();
    refresh();
  }
  function back(instant = false) {
    if (!away) return false;
    change(false, instant);
    return true;
  }
  label();
  ticket.onclick = () => change(!away);
  local.onclick = () => change(true);
  glass.addEventListener(
    'click',
    (event) => {
      // A tap on the tiny screen is a return gesture. Never dispatch
      // through it to a close button or document underneath the pointer.
      if (!back()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (!away || (event.target === ticket && [' ', 'Enter'].includes(event.key))) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      back(true);
    },
    true,
  );
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      start = 0;
      refresh();
    }
  });
  return {
    back,
    connect(fn) {
      onDeparture = fn;
    },
    get travel() {
      return travel;
    },
    update(now, view) {
      const t = start ? Math.max(0, (now - start) / 1000) : Infinity;
      const { nose, length, travel: position } = crossing(away ? t : 0, vertical.matches);
      const still = away && !start;
      const approach = returnFrom + (1 - returnFrom) * smooth(t / 0.68);
      travel = away ? approach * position : approach;
      const { exit, portrait } = view;
      const outside = exit + (t - 3.85) * (portrait ? 0.063 : 0.074);
      // Keep drawing until the last axle leaves the landscape, including
      // on wide screens where the outermost span is still in view.
      const moving = outside < 1 + view.length;
      state.train = still
        ? exit + (portrait ? 0.157 : 0.135)
        : away && t >= 3.85 && moving
          ? outside
          : -1;
      local.hidden = nose > 1 + length;
      if (!local.hidden) local.style.transform = `translateX(${(nose / length - 1) * 100}%)`;
      return away ? moving : t < 0.68;
    },
  };
}
