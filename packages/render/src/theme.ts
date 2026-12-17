/**
 * Tema por tokens (`createSurface.theme`): `primaryColor`, `surfaceColor`, `radius` e, opcionais, `accentColor` e
 * `displayFont` vêm do servidor; os tons e o resto ficam neste pacote (`styles.css`), e os arquivos de fonte, no app. Os
 * tokens viram variáveis CSS no contêiner da surface; a `displayFont`, o atributo `data-display` dele.
 */
import type { CSSProperties } from "react";
import type { CanduraTheme } from "./catalog";
import { inkOf, solidOf } from "./contrast";

const RADIUS: Record<string, string> = { none: "0px", sm: "4px", md: "8px", lg: "14px" };

export function themeStyle(theme: CanduraTheme | undefined): CSSProperties {
  const style: Record<string, string> = {};
  if (theme?.primaryColor) {
    style["--cd-primary"] = theme.primaryColor;
    style["--cd-primary-solid"] = solidOf(theme.primaryColor);
    style["--cd-primary-ink"] = inkOf(theme.primaryColor);
  }
  if (theme?.accentColor) {
    style["--cd-accent"] = theme.accentColor;
    style["--cd-accent-ink"] = inkOf(theme.accentColor);
    // Com duas cores declaradas, o tom `primary` é a primeira. Sem a segunda, ele fica o do CSS, como sempre foi.
    if (theme.primaryColor) style["--cd-tone-primary"] = inkOf(theme.primaryColor);
  }
  if (theme?.surfaceColor) style["--cd-surface"] = theme.surfaceColor;
  if (theme?.radius) style["--cd-radius"] = RADIUS[theme.radius] ?? RADIUS.md!;
  return style as CSSProperties;
}
