// Neon halo drawn around a graph node. The centre stays clear, so the node itself is not tinted.
const made = {};
export function halo(color) {
  made[color] ||= `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><radialGradient id="g"><stop offset=".45" stop-color="${color}" stop-opacity="0"/><stop offset=".51" stop-color="${color}" stop-opacity="1"/><stop offset=".65" stop-color="${color}" stop-opacity=".5"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="100" cy="100" r="100" fill="url(#g)"/></svg>`)}`;
  return made[color];
}
export const PICKED_GLOW = '#ff4d5e';
