/**
 * Conferências de leitura de uma tela já desenhada, no navegador real: o contraste e o tamanho de cada texto, o texto sobre
 * as formas decorativas, o conteúdo cortado e a rolagem lateral.
 */
import type { Page } from "@playwright/test";

/** Os textos com contraste menor que 4,5:1 ou com menos de 12 px, um por linha. */
export function textosIlegiveis(page: Page, raiz: string): Promise<string[]> {
  return page.evaluate((seletor) => {
    const tela = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (cor: string): number[] => {
      tela.clearRect(0, 0, 1, 1);
      tela.fillStyle = cor;
      tela.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = tela.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const sobre = (cima: number[], baixo: number[]) => [0, 1, 2].map((i) => cima[i]! * cima[3]! + baixo[i]! * (1 - cima[3]!)).concat(1);
    const luz = (cor: number[]) => {
      const [r, g, b] = cor.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const razao = (a: number[], b: number[]) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
    /** Os fundos possíveis do elemento: a cor, ou cada cor do degradê, sobre o que há embaixo. */
    const fundos = (elemento: Element | null): number[][] => {
      if (!elemento) return [[255, 255, 255, 1]];
      const { backgroundColor, backgroundImage } = getComputedStyle(elemento);
      const paradas = backgroundImage.match(/(?:rgba?|color|oklab|oklch)\([^()]*\)/g);
      const camadas = (paradas ?? [backgroundColor]).map(rgba);
      if (camadas.every((cor) => cor[3] === 1)) return camadas;
      const baixo = fundos(elemento.parentElement);
      return camadas.flatMap((cima) => baixo.map((cor) => sobre(cima, cor)));
    };
    const achados: string[] = [];
    const textos = document.createTreeWalker(document.querySelector(seletor)!, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
      const texto = textos.currentNode.textContent!.trim();
      const pai = textos.currentNode.parentElement!;
      if (!texto || pai.closest(".cd-visually-hidden, style, script") || !pai.getClientRects().length) continue;
      const estilo = getComputedStyle(pai);
      const pior = Math.min(...fundos(pai).map((fundo) => razao(sobre(rgba(estilo.color), fundo), fundo)));
      if (pior < 4.5) achados.push(`${texto}: contraste ${pior.toFixed(2)}`);
      if (Number.parseFloat(estilo.fontSize) < 12) achados.push(`${texto}: ${estilo.fontSize}`);
    }
    return achados;
  }, raiz);
}

/** Os textos dentro de `raiz` que encostam num círculo das formas decorativas do `Hero`. */
export function textosSobreFormas(page: Page, raiz: string): Promise<string[]> {
  return page.evaluate((seletor) => {
    const circulos = [...document.querySelectorAll(".cd-hero .cd-shapes > *")].map((forma) => forma.getBoundingClientRect()).filter((r) => r.width > 0);
    const achados: string[] = [];
    const textos = document.createTreeWalker(document.querySelector(seletor)!, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
      const pai = textos.currentNode.parentElement!;
      // Os cartões têm fundo próprio por cima das formas, e o cabeçalho do SDK também.
      if (!textos.currentNode.textContent!.trim() || pai.closest(".cd-visually-hidden, .cd-card, .cd-panel, .cd-item, .cd-badge, .cd-link-button, .cd-chip, .cd-steps-skip, .cd-app-header:not(.cd-app-header-own)")) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(textos.currentNode);
      for (const caixa of faixa.getClientRects()) {
        for (const c of circulos) {
          const [x, y, raio] = [c.left + c.width / 2, c.top + c.height / 2, c.width / 2];
          const [dx, dy] = [Math.max(caixa.left - x, 0, x - caixa.right), Math.max(caixa.top - y, 0, y - caixa.bottom)];
          if (Math.hypot(dx, dy) < raio) achados.push(textos.currentNode.textContent!.trim());
        }
      }
    }
    return achados;
  }, raiz);
}

/**
 * O conteúdo de `raiz` que passa da borda de quem o corta (a tela, ou um `overflow: hidden | clip`) sem uma área de rolagem
 * no meio do caminho: a pessoa não tem como chegar nele. Com o `clip` da `.cd-page`, a página nunca rola, e só isto o acha.
 */
export function conteudoCortado(page: Page, raiz: string): Promise<string[]> {
  return page.evaluate((seletor) => {
    const achados = new Set<string>();
    const conferir = (nome: string, caixa: DOMRect, pai: Element | null) => {
      let [esquerda, direita] = [caixa.left, caixa.right];
      for (let acima = pai; acima; acima = acima.parentElement) {
        const { overflowX, display } = getComputedStyle(acima);
        if (display === "contents" || overflowX === "visible") continue;
        const borda = acima.getBoundingClientRect();
        if (overflowX !== "auto" && overflowX !== "scroll" && (esquerda < borda.left - 1 || direita > borda.right + 1)) return void achados.add(nome);
        [esquerda, direita] = [Math.max(esquerda, borda.left), Math.min(direita, borda.right)];
        if (overflowX === "auto" || overflowX === "scroll") [esquerda, direita] = [borda.left, borda.right];
      }
      if (esquerda < -1 || direita > document.documentElement.clientWidth + 1) achados.add(nome);
    };
    const area = document.querySelector(seletor)!;
    const textos = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
      const pai = textos.currentNode.parentElement!;
      const texto = textos.currentNode.textContent!.trim();
      if (!texto || pai.closest(".cd-visually-hidden, style, script")) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(textos.currentNode);
      for (const caixa of faixa.getClientRects()) conferir(`${pai.closest("[class^=cd-]")?.className}: ${texto.slice(0, 40)}`, caixa, pai);
    }
    for (const desenho of area.querySelectorAll(".recharts-surface")) conferir("gráfico", desenho.getBoundingClientRect(), desenho.parentElement);
    return [...achados];
  }, raiz);
}

/** Quantos pixels a página rola para o lado. */
export const rolagemLateral = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
