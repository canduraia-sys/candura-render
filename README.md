# candura-render

Renderizadores web das views A2UI do [Candura SDK](https://github.com/canduraia-sys/candura-core): o catálogo
**Candura v1** (Basic do A2UI v0.9 por inteiro + componentes de dados) em React, com visual shadcn/Tailwind.

| Pasta | Conteúdo |
| :--- | :--- |
| `packages/render` | `@candura/a2ui-render-shadcn`: o catálogo composto (`canduraCatalog`, `supportedCatalogIds`), os componentes de dados (`Chart` sobre Recharts, `Table`, `Stat`, `Badge`, `Timeline`, `WeekGrid`, `Markdown` sanitizado, `Link` restrito às origens, `ParamBar`), os de composição (`Hero`, `Panel`), os de apresentação guiada (`Steps`, `Message`, `RichText`), o tema por tokens e o cliente das rotas (`CanduraView`, `CanduraSurface`). |
| `apps/viewer` | View Viewer (página única): fonte colada, URI do registry ou endpoint, com dados simulados pelo SDK (`POST /candura/v1/a2ui/preview`); abas de mensagens, modelo e problemas. Servido pelo frontend em `/candura/v1/a2ui/viewer` (nginx, alvo `dev` do `Dockerfile.frontend` do `candura-core`); em desenvolvimento, `pnpm --filter @candura/a2ui-viewer dev` (porta 5174, proxy de `/candura`). |
| `apps/app` | App web mínimo, com a base `/app/`: alvo dos links de view (o `public_url` do perfil `shadcn`) e dos testes. As rotas estão em [O app web](#o-app-web-base-app). |
| `tests/visual` | Playwright (desktop e celular) sobre `catalog/candura/v1/examples/*.json` e sobre quatro telas inteiras de exemplo (`telas.ts`), com a conferência do contraste, do tamanho do texto, das formas e da rolagem lateral (`auditoria.ts`). |
| `tests/e2e` | Playwright contra servidores do `candura-core`: o painel do BodyStrength (`admin_bodystrength.spec.ts`), a tela com identidade na origem do serviço (`identity_view.spec.ts`) e a espera pelos dados e as falhas, sob a CSP do serviço, com as respostas da API simuladas (`view_wait.spec.ts`). |
| `catalog/candura/v1` | Cópia do catálogo do SDK (`catalog.json`, `rules.txt`, `examples/`). **Não edite aqui.** |

## Contrato com o SDK

- O `catalogId` é o `$id` de `catalog/candura/v1/catalog.json` (`https://candura.dev/a2ui/catalogs/candura/v1/catalog.json`); a versão do pacote acompanha a do catálogo (`1.x` = v1).
- O catálogo e os exemplos vêm do SDK: `python _scripts/a2ui_publish_catalog.py --to-render` (no `candura-core`, valida antes de copiar). `--check` falha se as cópias divergirem.
- O renderizador declara os catálogos que entende (`X-A2UI-Catalogs`); sem catálogo comum, o SDK responde 406.
- A `ParamBar` não faz ação no servidor: refaz o GET da **mesma** rota com a query alterada. Enquanto a resposta não chega, a
  tela anterior fica à vista, com os dados esmaecidos (`aria-busy`) e "Atualizando…" na região de status; chegada a nova, o
  leitor de tela ouve "Tela atualizada.", e o foco volta ao controle que a pediu. O 503 com `Retry-After` na troca não
  muda isso: a tela de espera é só da abertura.
- A view nunca traz cor nem CSS: tons semânticos e o tema mínimo do `createSurface` (`primaryColor`, `surfaceColor`, `radius` e, opcionais, `accentColor` e `displayFont`).
- O recurso novo do catálogo é declarado pela view: sem declará-lo, nada muda de aparência (as imagens de referência antigas
  provam). O que cada um faz na tela está em [As telas compostas](#as-telas-compostas). O desenho do `Chart` é o mesmo em
  toda view, e mudou em 2026-12-17 (a linha da tabela).
- O servidor pode ser mais novo que o app: o campo do tema que o app não conhece é ignorado, e a surface que não se
  desenha, ou que traz um componente que o app não tem, mostra a falha com o botão "Atualizar a página", que traz o app
  mais novo, e não a tela em branco ou incompleta.

## As telas compostas

| Recurso | Na tela |
| :--- | :--- |
| `theme.accentColor` | A cor do `titleAccent`, da barra do `progress` e das formas decorativas. Com ela, o tom `primary` passa a ser a `primaryColor`; sem ela, o destaque é a `primaryColor`, e o tom `primary` é o coral do pacote, como sempre foi (menos dentro de `Hero`, `Panel` e da `Table` com `role`, onde é a `primaryColor`). |
| `theme.displayFont` | `serif` põe a Fraunces itálica no `titleAccent`, no subtítulo da capa, no subtítulo do topo que não tem `titleAccent` e nas citações (`role: "quote"`). O resto do título e os números ficam na Inter: só a itálica vai no app. `sans` ou ausente: tudo na Inter. |
| `Hero` | O `h1` da página, o sobretítulo com tom, o subtítulo e os filhos em linha, com quebra. `page`: 40 px, ou menos na tela estreita em que a maior palavra não caberia numa linha. `cover`: até 56 px, com as formas em cima no celular e à direita a partir de 1024 px. Com `decorated`, as formas sangram até a borda da página do app (`.cd-page`); noutro hospedeiro, ficam dentro do `Hero`. O texto nunca fica sobre elas. |
| `Panel` | Cartão com `h2`. Com tom, o fundo é a tinta clara dele, e o título, menor, tem a cor. O cartão de dentro (`Stat`, `Table`, `Link` card) perde a moldura, menos o `Stat` cheio. `showWhen` esconde com nulo, ausente, `false`, texto vazio ou lista vazia. |
| `Stat` | `solid`: branco sobre a cor. `progress`: barra com `role="meter"` e o nome do `label`, limitada a 0–100%; o que não é número não desenha. Na view com `Hero`, o tom declarado colore também o número. |
| `Table` com `role` | Abaixo de 640 px **do contêiner** (e não da janela), lista; acima, tabela. Uma forma só no DOM. No item com destino, o alvo do toque é o item inteiro, com um link só, de nome "título rótulo"; a célula nula na `action` deixa o item sem seta e sem toque. O rótulo da ação só é escrito quando nenhuma coluna tem o papel `badge`; com ela, fica a seta. A ordenação e a paginação são as da tabela. |
| `ParamBar` com `display: "chips"` | As opções em botões de 44 px (`aria-pressed`, num grupo com o nome do campo), no lugar da lista. Os campos do `clears` saem da linha: ficam atrás do botão "Outro período" ("Outros valores", se algum não for data), num formulário que pede todos e só vale no "Aplicar". Com um deles valendo, o botão dele é o marcado, e nenhuma opção; escolher uma opção os tira da query. |
| `Timeline` com `link` | O item com destino é um alvo só, com um link, de nome "data título rótulo", o rótulo e a seta à direita. Sem destino, o item é o de sempre. Dentro do `Panel`, o tom é um ponto sobre a linha. |
| `Steps` | Um passo à vista, com "Passo 2 de 9", as barras e os botões no pé da tela; `skippable` põe o "Pular". Todos os passos estão no documento (o que não é o corrente leva `hidden`), e a impressão mostra todos. Ao trocar, o foco vai ao passo, e o leitor de tela ouve o número e o nome. Com `stepHistory` (o app o liga), cada passo é uma entrada no histórico, sem mudar a URL: o Voltar do aparelho volta um passo, e recarregar mantém o lugar. Sem ela, o histórico da página que hospeda a surface não é tocado. |
| `Message` | O balão com quem fala escrito acima; `sent` à direita, na tinta da `primaryColor`. `voice` é um desenho com a duração, sem tocador; o leitor de tela ouve "Mensagem de voz, 2:14". |
| `RichText` | Cada trecho é um nó de texto: o HTML que vier nele aparece escrito. A marca desconhecida é texto comum, e o trecho fora da forma não aparece. `added` e `removed` levam "entrou:" e "saiu:" para o leitor de tela. |
| `Timeline` com `marker` | A etapa de um processo: o número no lugar do ponto, sobre a linha, e a etiqueta (`badge`) ao lado do título. Sem `at`, não há data. |
| `Chart` (em toda view) | Linha e contorno da área com 2 px. Até 31 linhas de dados, cada valor tem um ponto; com mais, só o que está sozinho entre nulos. Só com inteiros, o eixo não mostra fração nem sobra acima do maior valor. A legenda da série única de nome igual ao `title` não sai. |
| `Link` | `button` e `card` têm 44 px de altura no mínimo. O destino não permitido aparece apagado, sem link. |

**Contraste.** O texto em cor e o branco sobre a cor cheia têm 4,5:1 com qualquer `primaryColor` e `accentColor`: a cor clara
demais é escurecida no mesmo matiz, só o necessário, e só onde vira texto ou fundo de texto (`packages/render/src/contrast.ts`).
As formas decorativas usam a cor como veio.

## O app web (base `/app/`)

O app é construído com a base `/app/` (`base` do Vite; as rotas leem `import.meta.env.BASE_URL`) e servido na origem
do serviço: no deploy, o próprio servidor do SDK o serve (`A2uiNode(web=A2uiWebApp(directory=<apps/app/dist>))`, com
`CANDURA_A2UI_WEB_URL` = `CANDURA_PUBLIC_URL` + `/app`); em local, o nginx do grupo frontend do `candura-core`. O build
traz o `index.html` e a pasta `assets/` na raiz, como o serviço exige.

| Rota do app | Rota do SDK |
| :--- | :--- |
| `/app/views?uri=<uri>&<parâmetros>` | `GET /candura/v1/views?uri=<uri>&<parâmetros>` (a view por URI; com `identity=`, pela sessão do cookie) |
| `/app/views/{token}` | `GET /candura/v1/views/{token}` |
| `/app/p/{id}` | `GET /candura/v1/views/p/{id}` |
| `/app/example/{Componente}` | o exemplo do catálogo (testes visuais, sem servidor) |

- A query vai inteira à API, e a `ParamBar` refaz o mesmo GET com a query alterada. Na rota por URI, quando a tela nova
  chega, a query dela passa à barra de endereços (`history.replaceState`, sem entrada no histórico): recarregar, ou voltar
  de um link, reabre com a mesma escolha. Nas rotas de token e de publicação, não: a `ParamBar` manda também os valores que
  o link fixou, e eles não saem dele. O `fetch` vai à mesma origem com
  `credentials: "same-origin"`: o cookie `candura_session` (HttpOnly) vai junto, e o app não guarda nada em
  `localStorage` nem em `sessionStorage`.
- O 404 da API mostra a página fixa, centrada: o título "Esta tela não está disponível." e o subtítulo "Peça o link de
  novo na conversa.", sem distinguir o motivo (o SDK responde o mesmo 404 para a view que não existe, o link vencido e a
  sessão que falta). O 400 e o 406 mostram uma frase curta; no 400, a tela anterior continua, com a `ParamBar`, para a
  pessoa ajustar os valores. O resto (5xx, falha de rede) mostra "Não foi possível abrir esta tela agora. Tente de novo em
  instantes.", com o botão "Tentar de novo". O texto do servidor não aparece.
- **A espera pelos dados.** O 503 com `Retry-After: <segundos inteiros>` é o servidor ainda preparando os dados, e não
  uma falha: a tela avisa ("Estamos preparando os dados desta tela.") e repete o GET sozinha depois do tempo pedido, de
  no mínimo 2 s e no máximo 60 s. Com 10 minutos ao todo, contado o tempo das respostas, ela desiste e mostra o erro com
  o botão, que recomeça a conta. A página oculta não repete, e esse tempo não conta, nem com um pedido no ar; sair da tela
  ou trocar de view cancela. Já à espera, a falha de rede não a encerra: o pedido se repete em 5 s, e só a quarta falha de
  rede seguida mostra o erro (no celular, sair para a conversa derruba a conexão da página). Aberta a tela depois da
  espera, o leitor de tela ouve "A tela abriu.". O 503 sem o cabeçalho, ou com uma data nele, é uma falha comum, sem
  repetição. Numa API de outra origem, o navegador só mostra o cabeçalho com
  `Access-Control-Expose-Headers: Retry-After`.
- O nome do produto no cabeçalho ("Candura <produto>") vem do `VITE_CANDURA_PRODUCT`, lido no **build** (padrão:
  `µSaaS`). A aplicação o passa ao construir o app (a Neurodiv: `VITE_CANDURA_PRODUCT=Neurodiv pnpm --filter
  "@candura/a2ui-app..." build`); o core usa a chave `CANDURA_PRODUCT_NAME` na barra da página do link de entrada.
- O logo do cabeçalho vem do `VITE_CANDURA_LOGO`, também lido no **build**: o caminho **absoluto** de um arquivo `.png`
  (recomendado), `.svg`, `.webp` ou `.jpg`, quadrado, de 108 px ou mais (aparece com 36 px). O arquivo entra em `assets/` com
  hash no nome e é servido da própria origem. Com ele, o cabeçalho é o do produto: o logo e o nome (`VITE_CANDURA_PRODUCT`, ou
  "Candura" sem ele), sobre o fundo da página, sem a faixa coral. Sem ele, o cabeçalho de sempre. O caminho relativo, o arquivo
  que não existe e o formato fora da lista param o build.
- As origens de fora a que os links podem levar vêm do `VITE_CANDURA_LINK_ORIGINS`, também do **build**: uma ou mais origens
  https, sem caminho, separadas por vírgula (`https://t.me`). Sem ela, só a própria origem. O valor fora da forma para o build;
  o link para uma origem não declarada aparece apagado.
- O link de entrada do chat (`/candura/v1/identity/enter?t=…&next=…`) é do SDK: a página dele se envia sozinha, grava o
  cookie e leva a `/app/views?uri=…`. O botão "Entrar" é só a alternativa, para quando ela não pode se enviar (sem
  script, ou aberta por outro site).
- **A CSP do serviço é `default-src 'self'`**, sem exceção: nada de folha nem fonte de terceiros e nada de `<style>`,
  `style=` ou script inline no `index.html`. A Inter e a Fraunces itálica vão no build (`apps/app/src/fonts`, SIL OFL 1.1; a origem e a versão, em `app.css`) e o estilo da
  página, em `apps/app/src/app.css`; nenhum asset vira `data:` (`assetsInlineLimit: 0`). A CSP recusa o **atributo**
  `style` (no HTML ou por `setAttribute`), mas não o estilo posto pelo CSSOM (`element.style`, `styleMap` do Lit, as
  folhas construídas): o React, o Recharts e o tema da surface usam o CSSOM. O Markdown alinha as colunas de tabela por
  classe (`cd-align-left|center|right`), e não pelo `style` que o markdown-it escreveria. O e2e abre cada exemplo do
  catálogo sob a CSP do serviço e falha com qualquer `securitypolicyviolation`.
- **Limites conhecidos da `ParamBar` em botões, para a 0.2.5.** (1) As datas digitadas em "Outro período" e ainda não
  aplicadas se perdem se a resposta de uma troca anterior chega: a surface nova monta outra barra. (2) Depois do 400, o
  botão escolhido continua marcado, com a tela anterior à vista.
- **Limite conhecido: o `Text` do Basic com `weight`.** O `Text` do `@a2ui/web_core` escreve `style="flex: N;"` como
  atributo (Lit) quando o componente traz `weight` numérico, e a CSP o recusa: o texto aparece, sem o `flex-grow` da
  `Row`/`Column` (nos demais componentes do Basic, o `weight` não tem efeito nesta versão). Nenhum exemplo do catálogo
  usa `weight` no `Text`, e a view servida com a CSP não deve usá-lo. Contornar no renderer pediria reescrever o
  `render` do elemento do Basic (o binder do `@a2ui/web_core` repassa a propriedade mesmo fora do esquema).

## Desenvolvimento

```bash
pnpm install
pnpm -r build && pnpm -r test          # unidade (Vitest, jsdom) e visual (Playwright)
pnpm --filter @candura/a2ui-visual-tests test:update   # regrava as imagens de referência
pnpm --filter @candura/a2ui-app dev                     # app em :5173/app/, /candura → CANDURA_PUBLIC_URL (:8000)
pnpm --filter @candura/a2ui-e2e-tests test              # ponta a ponta (CANDURA_CORE_REPO, CANDURA_PYTHON)
```

Requer Node ≥ 22 e pnpm (Chromium do Playwright: `pnpm --filter @candura/a2ui-visual-tests exec playwright install chromium`).

O ponta a ponta sobe, em ordem, o `vite preview` do app (4174, que constrói o app antes), o BodyStrength com a semente
(8811) e o servidor de identidade do core (`candura.core.tests.fixtures.identity_e2e_server`, 8812, com
`CANDURA_DOTENV=0`), que serve o build em `http://localhost:8812/app/` e grava os links de entrada em
`tests/e2e/.identidade.json` (fora do git: os links valem por 600 s). Os links são de uso único: sem `retries`. O
health vai a `127.0.0.1`; o navegador, sempre a `localhost` (o cookie `Secure` vale em `http://localhost`).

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
