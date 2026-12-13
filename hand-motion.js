// The game commits the hand immediately. Only these inert, two-sided cards
// travel across the controls. The real buttons always belong to the new hand.
function geometry(node) {
  const r = node.getBoundingClientRect();
  return {
    x: r.left + r.width / 2, y: r.top + r.height / 2,
    w: node.offsetWidth, h: node.offsetHeight,
  };
}

export function measureHand(row) {
  return new Map(Array.from(row.children, node => [node, {
    ...geometry(node), angle: parseFloat(getComputedStyle(node).getPropertyValue('--fan-rot')) || 0,
  }]));
}

function makeFlight(node, box) {
  const flight = document.createElement('div');
  flight.className = 'hand-flight';
  flight.inert = true;
  flight.setAttribute('aria-hidden', 'true');
  Object.assign(flight.style, {
    width: box.w + 'px', height: box.h + 'px',
    left: (box.x - box.w / 2) + 'px', top: (box.y - box.h / 2) + 'px',
  });
  const face = node.cloneNode(true);
  face.classList.remove('selected', 'will-score', 'is-reordering', 'tarot-flash');
  face.removeAttribute('data-uid');
  face.removeAttribute('aria-pressed');
  face.tabIndex = -1;
  // cloneNode doesn't copy the progressive image's load listener.
  const portrait = face.querySelector('.card-face-art-img');
  if (portrait) {
    const reveal = () => {
      if (!portrait.naturalWidth) return;
      portrait.style.opacity = '';
      face.querySelector('.card-center-pip').style.display = 'none';
    };
    if (portrait.complete) reveal();
    else portrait.addEventListener('load', reveal, { once: true });
  }
  const back = document.createElement('div');
  back.className = 'dv-card-back';
  flight.append(face, back);
  return flight;
}

function pose(x, y, angle, flip, scale) {
  return `translate3d(${x}px,${y}px,0) perspective(650px) rotateZ(${angle}deg) rotateY(${flip}deg) scale(${scale})`;
}

export function createHandMotion(el, audio) {
  const active = new Map();

  function animate(node, frames, duration, delay, cleanup) {
    const anim = node.animate(frames, { duration, delay, fill: 'both' });
    active.set(anim, cleanup);
    // Reveal the real card and retire its copy before the next paint.
    anim.finished.then(() => {
      if (!active.delete(anim)) return;
      anim.cancel();
      cleanup?.(true);
    }, () => { /* settle() takes care of interrupted animations. */ });
  }

  function settle() {
    for (const [anim, cleanup] of active) {
      anim.cancel();
      cleanup?.(false);
    }
    active.clear();
  }

  // A new gesture should use the final hand geometry, even mid-deal.
  el.handCardsRow.addEventListener('pointerdown', settle, true);
  window.addEventListener('resize', settle, { passive: true });
  document.addEventListener('visibilitychange', settle);

  function play(before, discard, speed) {
    const after = measureHand(el.handCardsRow);
    const removed = discard ? [...before].filter(([node]) => !after.has(node)) : [];
    const added = [...after].filter(([node]) => !before.has(node));
    const deck = geometry(el.deckPill.querySelector('.dv-stack-base'));
    const pile = geometry(el.btnDiscard);
    const rate = Math.max(.5, Math.min(speed, 4));
    const stagger = Math.min(65, 500 / Math.max(1, added.length - 1));
    const lead = removed.length ? 185 + (removed.length - 1) * 24 : 0;

    removed.forEach(([node, box], i) => {
      const flight = makeFlight(node, box);
      el.gameRoot.append(flight);
      const dx = pile.x - box.x, dy = pile.y - box.y;
      const turn = dx < 0 ? -1 : 1;
      animate(flight, [
        { transform: pose(0, 0, box.angle * .25, 0, 1), easing: 'ease-out' },
        { transform: pose(dx * .08, -box.h * .19, turn * 9, 12, 1.05), offset: .26, easing: 'ease-in' },
        { transform: pose(dx * .72, dy * .58, turn * 21, 133, .72), offset: .77 },
        { transform: pose(dx, dy, turn * 32, 180, .02) },
      ], 355 / rate, i * 30 / rate, () => flight.remove());
    });

    // Translate survivors from their previous screen positions. This also
    // handles a card crossing rows when a portrait hand is sorted on draw.
    for (const [node, box] of after) {
      const old = before.get(node);
      if (!old) continue;
      const dx = old.x - box.x, dy = old.y - box.y;
      if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      animate(node, [
        { translate: `${dx}px ${dy}px`, easing: 'cubic-bezier(.24,.74,.21,1)' },
        { translate: '0px 0px' },
      ], 285 / rate, lead * .45 / rate);
    }

    added.forEach(([node, box], i) => {
      const flight = makeFlight(node, box);
      el.gameRoot.append(flight);
      const dx = deck.x - box.x, dy = deck.y - box.y;
      const lift = Math.min(box.h * .85, 25 + Math.hypot(dx, dy) * .16);
      const duration = 435 / rate;
      const delay = (lead + i * stagger) / rate;
      // Opacity leaves hit testing at the destination, clear of the deck and controls.
      animate(node, [{ opacity: 0 }, { opacity: 0 }], duration, delay);
      animate(flight, [
        { transform: pose(dx, dy, 0, -180, deck.h / box.h), easing: 'cubic-bezier(.3,0,.65,1)' },
        { transform: pose(dx * .42, dy * .36 - lift, -13, -110, .91), offset: .44, easing: 'ease-out' },
        { transform: pose(dx * .025, -box.h * .09, box.angle + 3, -5, 1.045), offset: .82, easing: 'ease-out' },
        { transform: pose(0, 0, box.angle, 0, 1) },
      ], duration, delay, landed => {
        flight.remove();
        if (landed && (i === added.length - 1 || i % Math.ceil(rate) === 0)) {
          audio.playDeal(i, (box.x / innerWidth - .5) * .8);
        }
      });
    });
  }

  return { settle, play };
}
