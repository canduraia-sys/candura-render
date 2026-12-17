/**
 * Contraste de cores (WCAG 2.2, §1.4.3): as cores do tema vêm do servidor, e o texto precisa de 4,5:1. A cor que não tem
 * contraste é escurecida só até ter, pela claridade do OKLab, que mantém o matiz e a saturação (multiplicar o RGB levaria o
 * coral ao marrom).
 */
type Triple = [number, number, number];

const WHITE = "#ffffff";
const MIN = 4.5;
/** A fração da cor no fundo das etiquetas e dos cartões com tom (`styles.css`: 12% no máximo). */
const TINT = 0.12;

const parse = (hex: string): Triple => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as Triple;
const format = (rgb: Triple): string => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

/** `amount` (0 a 1) de `color` sobre `base`, como o `color-mix(in srgb, …)` do CSS. */
export function mix(color: string, base: string, amount: number): string {
  const under = parse(base);
  return format(parse(color).map((value, index) => value * amount + under[index]! * (1 - amount)) as Triple);
}

/** O canal de 0 a 255 na luz linear, e a volta. */
const linear = (value: number): number => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
const encoded = (light: number): number => {
  const value = Math.min(1, Math.max(0, light));
  return 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
};

/** O OKLab de uma cor (claridade, verde-vermelho, azul-amarelo), e a volta; as matrizes são as de Björn Ottosson. */
function toOklab(hex: string): Triple {
  const [r, g, b] = parse(hex).map(linear) as Triple;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7825717662 * m - 0.808675766 * s];
}

function fromOklab([light, a, b]: Triple): string {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return format([
    encoded(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    encoded(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encoded(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]);
}

function luminance(hex: string): number {
  const [red, green, blue] = parse(hex).map(linear) as Triple;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** A razão de contraste entre duas cores `#rrggbb`, de 1 a 21. */
export function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** A cor, escurecida de 1% em 1% até o fundo dela (`backgroundOf`) dar o contraste mínimo. */
function darken(color: string, backgroundOf: (candidate: string) => string): string {
  const [light, a, b] = toOklab(color);
  let candidate = color.toLowerCase();
  for (let less = 0.01; contrast(candidate, backgroundOf(candidate)) < MIN; less += 0.01) candidate = fromOklab([light - less, a, b]);
  return candidate;
}

/** A cor cheia que recebe texto branco. */
export const solidOf = (color: string): string => darken(color, () => WHITE);

/** A cor como texto, sobre o branco ou sobre a tinta clara dela mesma. */
export const inkOf = (color: string): string => darken(color, (candidate) => mix(candidate, WHITE, TINT));
