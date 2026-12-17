// Monta as mensagens de uma surface de teste: os componentes (o primeiro é a raiz), os dados e o tema.
import { CANDURA_V1 } from "../src";

export type Component = { id: string; component: string } & Record<string, unknown>;

export function surface(components: Component[], data: unknown = {}, theme: Record<string, unknown> = {}): Record<string, unknown>[] {
  return [
    { version: "v0.9.1", createSurface: { surfaceId: "s", catalogId: CANDURA_V1, theme } },
    { version: "v0.9.1", updateComponents: { surfaceId: "s", components } },
    { version: "v0.9.1", updateDataModel: { surfaceId: "s", path: "/", value: data } },
  ];
}
