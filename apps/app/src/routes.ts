/**
 * As rotas do app web e a rota do SDK de cada uma. O app é construído com a base `/app/` (`base` do Vite) e servido
 * na origem do serviço (`A2uiNode(web=A2uiWebApp(...))`, ou o nginx em local): `CANDURA_A2UI_WEB_URL` =
 * `CANDURA_PUBLIC_URL` + `/app`, e o `fetch` vai à API da mesma origem, com o cookie da sessão.
 *
 * | App | SDK |
 * | :--- | :--- |
 * | `/app/views?uri=<uri>&<parâmetros>` | `GET /candura/v1/views?uri=<uri>&<parâmetros>` (a view por URI, com a sessão) |
 * | `/app/views/{token}` | `GET /candura/v1/views/{token}` |
 * | `/app/p/{id}` | `GET /candura/v1/views/p/{id}` |
 * | `/app/example/{Componente}` | o exemplo do catálogo (testes visuais, sem servidor) |
 *
 * A query vai inteira à API (os mesmos parâmetros); a `ParamBar` refaz o mesmo GET com a query alterada. Na rota por URI
 * (`byUri`), a query do app e a da API são a mesma: a alterada volta à barra de endereços. Nas outras, não: a `ParamBar`
 * manda também o valor que o link fixou, e ele não sai do link.
 */
export type Route = { kind: "view"; api: string; byUri?: true } | { kind: "example"; name: string } | { kind: "home" };

const API = "/candura/v1/views";

/** A rota de `pathname` sob a base do app (`import.meta.env.BASE_URL`, `/app/` no build); fora dela, `home`. */
export function routeOf(pathname: string, search = "", base: string = import.meta.env.BASE_URL): Route {
  const prefix = base.endsWith("/") ? base : `${base}/`;
  if (!pathname.startsWith(prefix)) return { kind: "home" };
  const rest = `/${pathname.slice(prefix.length)}`;
  if (/^\/views\/?$/.test(rest)) return new URLSearchParams(search).get("uri") ? { kind: "view", api: `${API}${search}`, byUri: true } : { kind: "home" };
  const token = /^\/views\/([^/]+)\/?$/.exec(rest);
  if (token) return { kind: "view", api: `${API}/${token[1]}${search}` };
  const publication = /^\/p\/([^/]+)\/?$/.exec(rest);
  if (publication) return { kind: "view", api: `${API}/p/${publication[1]}${search}` };
  const example = /^\/example\/([A-Za-z]+)\/?$/.exec(rest);
  if (example) return { kind: "example", name: example[1]! };
  return { kind: "home" };
}
