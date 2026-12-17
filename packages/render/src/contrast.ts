/**
 * Contraste de cores (WCAG 2.2, §1.4.3): as cores do tema vêm do servidor, e o texto precisa de 4,5:1. A cor que não tem
 * contraste é escurecida, no mesmo matiz, só até ter.
 */
type Rgb = [number, number, number];

const WHITE = "#ffffff";
const MIN = 4.5;
/** A fração da cor no fundo das etiquetas e dos cartões com tom (`styles.css`: 12% no máximo). */
const TINT = 0.12;

const parse = (hex: string): Rgb => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as Rgb;
const format = (rgb: Rgb): string => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

/** `amount` (0 a 1) de `color` sobre `base`, como o `color-mix(in srgb, …)` do CSS. */
export function mix(color: string, base: string, amount: number): string {
  const under = parse(base);
  return format(parse(color).map((value, index) => value * amount + under[index]! * (1 - amount)) as Rgb);
}

function luminance(hex: string): number {
  const [red, green, blue] = parse(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** A razão de contraste entre duas cores `#rrggbb`, de 1 a 21. */
export function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** A cor, escurecida de 1% em 1% até o fundo dela (`backgroundOf`) dar o contraste mínimo. */
function darken(color: string, backgroundOf: (candidate: string) => string): string {
  let candidate = color.toLowerCase();
  for (let kept = 99; contrast(candidate, backgroundOf(candidate)) < MIN; kept -= 1) candidate = mix(color, "#000000", kept / 100);
  return candidate;
}

/** A cor cheia que recebe texto branco. */
export const solidOf = (color: string): string => darken(color, () => WHITE);

/** A cor como texto, sobre o branco ou sobre a tinta clara dela mesma. */
export const inkOf = (color: string): string => darken(color, (candidate) => mix(candidate, WHITE, TINT));
