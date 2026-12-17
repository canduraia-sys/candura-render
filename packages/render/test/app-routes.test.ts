/// <reference types="vite/client" />
// As rotas do app web (`apps/app/src/routes.ts`) sob a base `/app/`. O teste mora aqui porque o app não tem executor de
// testes próprio (o `vitest` é dependência só deste pacote) e a esteira roda os unitários deste pacote.
import { describe, expect, it } from "vitest";
import { routeOf } from "../../../apps/app/src/routes";

const BASE = "/app/";
const URI = "?uri=view%3A%2F%2F%2Fglobal%3Aneurodiv%2FFichaSessao&sessao_id=s1";

describe("rotas do app", () => {
  it("a view por URI leva a query inteira à API", () => {
    expect(routeOf("/app/views", URI, BASE)).toEqual({ kind: "view", api: `/candura/v1/views${URI}`, byUri: true });
    expect(routeOf("/app/views/", URI, BASE)).toEqual({ kind: "view", api: `/candura/v1/views${URI}`, byUri: true });
    expect(routeOf("/app/views", "?sessao_id=s1", BASE)).toEqual({ kind: "home" }); // sem o `uri`
  });

  it("o token, a publicação e o exemplo, sob a base; a query deles não volta ao endereço, nem com um `uri` nela", () => {
    expect(routeOf("/app/views/tok.en", URI, BASE)).not.toHaveProperty("byUri");
    expect(routeOf("/app/views/tok.en", "?semanas=8", BASE)).toEqual({ kind: "view", api: "/candura/v1/views/tok.en?semanas=8" });
    expect(routeOf("/app/p/abc/", "", BASE)).toEqual({ kind: "view", api: "/candura/v1/views/p/abc" });
    expect(routeOf("/app/example/Stat", "", BASE)).toEqual({ kind: "example", name: "Stat" });
  });

  it("fora da base, ou na raiz dela, a página inicial", () => {
    for (const caminho of ["/views/tok", "/p/abc", "/app", "/app/", "/application/p/abc", "/app/outra"]) {
      expect(routeOf(caminho, "", BASE)).toEqual({ kind: "home" });
    }
  });

  // A base `/app/` de verdade (a do `vite.config.ts` do app) é conferida no e2e (`identity_view.spec.ts`), que abre o
  // build servido em `/app/`; aqui, o vitest roda com a base `/`.
  it("sem a base explícita, usa a do ambiente (`import.meta.env.BASE_URL`; no vitest, `/`)", () => {
    expect(import.meta.env.BASE_URL).toBe("/");
    expect(routeOf("/p/abc")).toEqual({ kind: "view", api: "/candura/v1/views/p/abc" });
    expect(routeOf("/app/p/abc")).toEqual({ kind: "home" }); // `/app/p/abc` na base `/`: o caminho `app/p/abc`
  });
});
