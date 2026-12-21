export const COLOR_FAMILIES = {
  black: ['black', 'charcoal', 'jet', 'ebony', 'graphite'],
  white: ['white', 'ivory', 'cream', 'off-white', 'pearl'],
  gray: ['gray', 'grey', 'silver', 'slate', 'ash'],
  blue: ['blue', 'navy', 'sky', 'cobalt', 'indigo', 'teal', 'denim'],
  red: ['red', 'crimson', 'maroon', 'burgundy', 'scarlet', 'ruby'],
  green: ['green', 'olive', 'emerald', 'mint', 'forest', 'sage', 'lime'],
  yellow: ['yellow', 'gold', 'mustard', 'amber', 'lemon'],
  orange: ['orange', 'coral', 'peach', 'rust', 'copper'],
  purple: ['purple', 'violet', 'lavender', 'plum', 'lilac'],
  pink: ['pink', 'rose', 'magenta', 'blush', 'salmon'],
  brown: ['brown', 'tan', 'beige', 'khaki', 'bronze', 'chestnut', 'camel'],
};

const COLOR_TO_FAMILY = Object.entries(COLOR_FAMILIES).reduce(
  (lookup, [family, aliases]) => {
    for (const alias of aliases) {
      lookup[alias] = family;
    }
    return lookup;
  },
  {}
);

export function normalizeColor(color) {
  return String(color ?? '')
    .trim()
    .toLowerCase();
}

export function getColorFamily(color) {
  const normalized = normalizeColor(color);
  return COLOR_TO_FAMILY[normalized] || null;
}
