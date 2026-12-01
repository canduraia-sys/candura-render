# candura-render

Renderizadores web das views A2UI do [Candura SDK](https://github.com/canduraia-sys/candura-core): o catálogo
**Candura v1** (Basic do A2UI v0.9 por inteiro + componentes de dados) em React, com visual shadcn/Tailwind.

| Pasta | Conteúdo |
| :--- | :--- |
| `packages/render` | `@candura/a2ui-render-shadcn`: o catálogo composto (`canduraCatalog`, `supportedCatalogIds`), os componentes de dados (`Chart` sobre Recharts, `Table`, `Stat`, `Badge`, `Timeline`, `WeekGrid`, `Markdown` sanitizado, `Link` restrito às origens, `ParamBar`), o tema por tokens e o cliente das rotas (`CanduraView`, `CanduraSurface`). |
| `apps/viewer` | View Viewer (página única): fonte colada, URI do registry ou endpoint, com dados simulados pelo SDK (`POST /candura/v1/a2ui/preview`); abas de mensagens, modelo e problemas. Servido pelo frontend em `/candura/v1/a2ui/viewer` (nginx, alvo `dev` do `Dockerfile.frontend` do `candura-core`); em desenvolvimento, `pnpm --filter @candura/a2ui-viewer dev` (porta 5174, proxy de `/candura`). |
| `apps/app` | App web mínimo: alvo dos links `/views/{token}` e `/p/{id}` (o `public_url` do perfil `shadcn`) e dos testes. |
| `tests/visual` | Playwright (desktop e celular) sobre `catalog/candura/v1/examples/*.json`. |
| `catalog/candura/v1` | Cópia do catálogo do SDK (`catalog.json`, `rules.txt`, `examples/`). **Não edite aqui.** |

## Contrato com o SDK

- O `catalogId` é o `$id` de `catalog/candura/v1/catalog.json` (`https://candura.dev/a2ui/catalogs/candura/v1/catalog.json`); a versão do pacote acompanha a do catálogo (`1.x` = v1).
- O catálogo e os exemplos vêm do SDK: `python _scripts/a2ui_publish_catalog.py --to-render` (no `candura-core`, valida antes de copiar). `--check` falha se as cópias divergirem.
- O renderizador declara os catálogos que entende (`X-A2UI-Catalogs`); sem catálogo comum, o SDK responde 406.
- A `ParamBar` não faz ação no servidor: refaz o GET da **mesma** rota com a query alterada.
- A view nunca traz cor nem CSS: tons semânticos e o tema mínimo (`primaryColor`, `surfaceColor`, `radius`) do `createSurface`.

## Desenvolvimento

```bash
pnpm install
pnpm -r build && pnpm -r test          # unidade (Vitest, jsdom) e visual (Playwright)
pnpm --filter @candura/a2ui-visual-tests test:update   # regrava as imagens de referência
pnpm --filter @candura/a2ui-app dev                     # app em :5173, /candura → CANDURA_PUBLIC_URL (:8000)
```

Requer Node ≥ 22 e pnpm (Chromium do Playwright: `pnpm --filter @candura/a2ui-visual-tests exec playwright install chromium`).

## Branches e tags

Padrão combinado em 2026-12-01 (o mesmo nos repositórios `candura-core`, `candura-cli`, `candura-render` e
`candura-neurodiv`; a política completa está na §9 do `_docs/specs/roadmap-geral.md` do `candura-core`):

- **Branch:** `v<VERSION>.<RELEASE>.<SUBRELEASE>.<DEV>`, uma por rodada de desenvolvimento (`DEV`), com as ondas e as
  fases dentro dela. Fechada a rodada, a branch não recebe commits novos e é mantida até o fim do piloto.
- **Tag final:** `<VERSION>.<RELEASE>.<SUBRELEASE>`, sem o `v`, anotada, só no `main`, quando a subrelease fecha; o
  `main` só avança por fast-forward. O `version` do pacote é o mesmo `X.Y.Z`, sem a rodada.
- **Tag de ponto de onda:** `<VERSION>.<RELEASE>.<SUBRELEASE>-d<DEV>.a<N>` (por exemplo `0.2.4-d1.a2`), na branch da
  rodada, sem ir ao `main`.
- Branch e tag nunca têm o mesmo nome. Scripts e documentos citam o hash ou a tag, nunca a branch como commit.

Neste repositório: a rodada em curso é a `v0.2.4`; a 0.2.3 fechou com a tag `0.2.3` no `main` (o renderer da
`v0.2.3.13`, sem mudança na `v0.2.3.14`).
