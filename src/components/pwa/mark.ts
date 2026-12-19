// The Legal Mouse "Balance" mark as SVG markup in a 100x100 box. `tilt` rotates the beam (degrees).
export function markSvg(color = "#fff", tilt = 0): string {
  const r = (tilt * Math.PI) / 180, L = 33, cx = 50, cy = 29;
  const lx = cx - L * Math.cos(r), ly = cy - L * Math.sin(r), rx = cx + L * Math.cos(r), ry = cy + L * Math.sin(r);
  const pan = (x: number, y: number) =>
    `<path d="M${x - 11} ${y + 23} L${x} ${y + 1.5} L${x + 11} ${y + 23}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-opacity=".7"/>` +
    `<path d="M${x - 13.5} ${y + 23} h27 a13.5 8.5 0 0 1 -27 0z" fill="${color}"/>`;
  return (
    `<circle cx="50" cy="15.5" r="4" fill="${color}"/>` +
    `<rect x="47.6" y="19" width="4.8" height="62" rx="2.4" fill="${color}"/>` +
    `<line x1="${lx}" y1="${ly}" x2="${rx}" y2="${ry}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="50" cy="29" r="3.6" fill="${color}"/>` +
    pan(lx, ly) + pan(rx, ry) +
    `<path d="M36 87 h28 l-4.5 -6.5 h-19z" fill="${color}"/>` +
    `<rect x="30" y="86.5" width="40" height="5" rx="2.5" fill="${color}"/>`
  );
}
