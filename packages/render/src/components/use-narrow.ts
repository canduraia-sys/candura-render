import { useCallback, useState, type RefCallback } from "react";

/**
 * Se a largura medida do elemento está abaixo do `limit` (px), e a `ref` que o mede. A primeira medida sai antes da
 * primeira pintura; depois, a cada mudança. Sem largura (a aba escondida, o teste sem layout), fica o que estava.
 */
export function useNarrow(limit: number): [boolean, RefCallback<HTMLElement>] {
  const [narrow, setNarrow] = useState(false);
  const measure = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return undefined;
      const update = () => {
        const { width } = element.getBoundingClientRect();
        if (width > 0) setNarrow(width < limit);
      };
      const observer = new ResizeObserver(update);
      observer.observe(element);
      update();
      return () => observer.disconnect();
    },
    [limit],
  );
  return [narrow, measure];
}
