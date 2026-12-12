// Solid inks keep the ticket independent of SVG definitions when it is cloned for dragging.
const paper = '#fff0bf';
const red = '#b7351e';
const ink = '#311e1a';
const gold = '#df9a3a';

const stamps = {
  overstock: `
    <path d="M-20 18l-9-29 17-6 6 29zM20 18l9-29-17-6-6 29z"/>
    <rect x="-14" y="-22" width="28" height="43" rx="3" stroke="${paper}" stroke-width="2"/>
    <path fill="${paper}" d="M0-14C-5-8-10-6-10 0A5 5 0 0 0-1 4L-5 11H5L1 4A5 5 0 0 0 10 0Q10-5 0-14Z"/>`,
  grabber: `
    <path d="M-11 23c0-10-11-11-14-24q2-4 6-1l7 7-5-20c-1-5 5-7 7-2l5 13-2-18c0-5 7-6 7-1l2 17 2-15c1-5 7-4 7 1L9-4l6-10c2-4 7-2 6 2L15 6q-5 11-5 17Z"/>
    <path fill="${paper}" d="M1-3Q2 5 10 6Q2 7 1 17Q0 7-8 6Q0 5 1-3Z"/>`,
  wasteful: `
    <path d="M-19 0h38l-5 23h-28zM-21-6h42v4h-42z"/>
    <path stroke="${paper}" stroke-width="3" d="M-9 3l2 16M0 3v16M9 3L7 19"/>
    <path d="M-12-8l10-18 17 10-5 8z"/>
    <path fill="${paper}" d="M-5-14l6-6 2 8z"/>`,
  paint_brush: `
    <path d="M-6-4Q18-28 22-22Q26-18 4 6Z"/>
    <path fill="${red}" d="M-8-3L3 8-1 12-12 1Z"/>
    <path d="M-13 3l10 10q-4 11-22 8c11-6 2-13 12-18Z"/>
    <path fill="${red}" d="M5 23q8-5 17-3c-4-4-12-5-21-1l-6 4z"/>`,
  clearance_sale: `
    <path d="M-26 6L-18-18 6-26 26-6-6 26Z"/>
    <g fill="${paper}"><circle cx="-12" cy="-12" r="3.2"/>
      <path d="M-9 11L10-8l3 3-19 19Z"/>
      <circle cx="-5" cy="-4" r="4"/><circle cx="8" cy="8" r="4"/></g>`,
  seed_money: `
    <path d="M-2 5Q2-12-18-16Q-9-14-6-6C-18-6-22-15-24-22Q-5-23 0-11Q6-25 24-22Q21-7 6-6Q9-14 18-16Q-1-11 2 5Z"/>
    <circle cy="11" r="14"/><circle cy="11" r="10" fill="none" stroke="${paper}" stroke-width="1.5"/>
    <path d="M-4 7h8v8h-8z" fill="${paper}"/>`,
  crystal_ball: `
    <circle cy="-5" r="19"/>
    <path d="M-17 12Q0 21 17 12L21 22H-21Z"/>
    <path fill="${paper}" d="M-2-20A15 15 0 0 0 3 9Q-18 3-2-20ZM6-16Q7-9 14-8Q7-7 6 1Q5-7-2-8Q5-9 6-16Z"/>`,
  reroll_surplus: `
    <path d="M-26 2A26 26 0 0 1 16-20l5-5 1 16-16-2 6-5A21 21 0 0 0-26 2ZM26-2A26 26 0 0 1-16 20l-5 5-1-16 16 2-6 5A21 21 0 0 0 26-2Z"/>
    <g transform="rotate(-17)"><rect x="-12" y="-12" width="24" height="24" rx="4"/>
      <path stroke="${paper}" stroke-width="5" stroke-linecap="round" d="M-6-6h.1M0 0h.1M6 6h.1"/></g>`,
};

export function renderVoucherArt(voucher) {
  const name = String(voucher.name).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const stamp = stamps[voucher.voucherId ?? voucher.id] ?? stamps.overstock;
  const flourish = `
    <path fill="${red}" d="M10 42h16Q12 51 10 67Zm0 65h16Q12 98 10 82Z"/>
    <path fill="${ink}" d="M11 74l5-9 5 9-5 9z"/>
    <path fill="${gold}" d="M12 74h8l-4 6zM10 35h29L10 39zm0 78h29l-29-4z"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160" width="100%" height="100%" aria-hidden="true"
    font-family="Songti SC, SimSun, Noto Serif CJK SC, serif" font-weight="900" text-anchor="middle">
    <path fill="${paper}" stroke="${gold}" stroke-width="2" d="M10 1H110L119 10V112A6 6 0 0 0 119 124V150L110 159H10L1 150V124A6 6 0 0 0 1 112V10Z"/>
    <path fill="${red}" d="M12 4h96l8 8v20H4V12Z"/>
    <path fill="${gold}" d="M10 19l14-5-5 5 5 5zm100 0-14-5 5 5-5 5z"/>
    <text x="61" y="26" fill="${paper}" font-size="20" letter-spacing="2">优惠券</text>
    <path fill="none" stroke="${red}" stroke-width="2.5" d="M5 31v79M115 31v79M5 126v22l7 7h96l7-7v-22"/>
    ${flourish}<g transform="translate(120 0) scale(-1 1)">${flourish}</g>
    <g transform="translate(60 74)">
      <circle r="38" fill="${gold}" stroke="${red}" stroke-width="3" stroke-dasharray="2 3"/>
      <circle r="34" fill="${paper}" stroke="${red}" stroke-width="3"/>
      <circle r="30" fill="none" stroke="${gold}" stroke-width="1.4"/>
      <g fill="${ink}">${stamp}</g>
    </g>
    <path stroke="${red}" stroke-width="2" stroke-dasharray="4 3" d="M9 118h102"/>
    <text x="60" y="146" fill="${ink}" font-size="23">${name}</text>
  </svg>`;
}
