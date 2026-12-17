/**
 * Três telas inteiras com os recursos do topo, do cartão e da lista, com conteúdo de exemplo: a de uso diário (`PAINEL`), a
 * de um documento (`DOCUMENTO`) e a de um período, com os botões e os gráficos (`PERIODO`), mais a capa (`CAPA`). `LINKS`
 * são os links no texto, fora delas, com a cor de tema pedida; `LISTAS`, a `List` do Basic; `LARGA`, o conteúdo mais largo
 * que a tela do celular; `TITULOS`, o Markdown com títulos e listas.
 */
const CATALOGO = "https://candura.dev/a2ui/catalogs/candura/v1/catalog.json";
const TEMA = { primaryColor: "#0f7c7a", surfaceColor: "#ffffff", radius: "md", accentColor: "#ff7f6e", displayFont: "serif" };

const tela = (components: Record<string, unknown>[], value: unknown, theme: Record<string, string> = TEMA) => [
  { version: "v0.9.1", createSurface: { surfaceId: "tela", catalogId: CATALOGO, theme } },
  { version: "v0.9.1", updateComponents: { surfaceId: "tela", components } },
  { version: "v0.9.1", updateDataModel: { surfaceId: "tela", path: "/", value } },
];
const badge = (text: string, tone = "neutral") => ({ text, tone });

export const PAINEL = tela(
  [
    { id: "root", component: "Column", children: ["topo", "kpis", "p_espera", "p_avisos", "p_turma", "p_convite"] },
    { id: "topo", component: "Hero", title: "Sua", titleAccent: "semana", subtitle: "De segunda, 14, a domingo, 20 de dezembro", decorated: true },
    { id: "kpis", component: "Row", children: ["k_turma", "k_aulas", "k_cota"] },
    { id: "k_turma", component: "Stat", label: "Alunos ativos", value: 12, emphasis: "solid" },
    { id: "k_aulas", component: "Stat", label: "Aulas na semana", value: 9, delta: "+2", trend: "up" },
    { id: "k_cota", component: "Stat", label: "Cota do período", value: "640 de 1.000", format: "text", progress: { path: "/cota" }, caption: "Cabem mais 32 aulas" },
    { id: "p_espera", component: "Panel", title: "Esperando você", tone: "warning", child: "t_espera", showWhen: { path: "/espera" } },
    {
      id: "t_espera", component: "Table", rows: { path: "/espera" }, columns: [
        { key: "dia", label: "Dia", format: "date", role: "leading" },
        { key: "nome", label: "Aluno", role: "title" },
        { key: "tipo", label: "Tipo", role: "detail" },
        { key: "ref", label: "Referência", role: "detail" },
        { key: "prazo", label: "Prazo", format: "badge", role: "badge" },
        { key: "abrir", label: "", format: "link", role: "action" },
      ],
    },
    { id: "p_avisos", component: "Panel", title: "Avisos", child: "m_avisos", showWhen: { path: "/avisos" } },
    { id: "m_avisos", component: "Markdown", text: { path: "/avisos" } },
    { id: "p_turma", component: "Panel", title: "Alunos", child: "t_turma" },
    {
      id: "t_turma", component: "Table", pageSize: 4, rows: { path: "/turma" }, columns: [
        { key: "sigla", label: "", role: "leading" },
        { key: "nome", label: "Aluno", role: "title" },
        { key: "abrir", label: "", format: "link", role: "action" },
      ],
    },
    { id: "p_convite", component: "Panel", decorated: true, child: "l_convite" },
    { id: "l_convite", component: "Link", variant: "card", label: "Conheça o painel", description: "O que cada número quer dizer, com exemplos", href: "/app/views/guia" },
  ],
  {
    cota: 0.36,
    avisos: "",
    espera: [
      { dia: "2026-12-16", nome: "Bruno", tipo: "Aula", ref: "hoje, 14h", prazo: badge("30 dias", "success"), abrir: { label: "Abrir rascunho", href: "/app/views/b" } },
      { dia: "2026-11-30", nome: "Maria Aparecida dos Santos", tipo: "Relatório", ref: "novembro", prazo: badge("6 dias", "warning"), abrir: null },
      { dia: "2026-12-12", nome: "Davi", tipo: "Aula", ref: "9h", prazo: badge("2 dias", "danger"), abrir: { label: "Abrir rascunho", href: "/app/views/d" } },
    ],
    turma: ["Ana Clara", "Bento", "Bruno", "Davi", "Lia"].map((nome) => ({ sigla: nome.split(" ").map((parte) => parte[0]).join(""), nome, abrir: { label: "Acompanhar", href: `/app/views/${nome[0]}` } })),
  },
);

export const DOCUMENTO = tela(
  [
    { id: "root", component: "Column", children: ["topo", "p_texto", "p_falta", "t_sinais", "p_funcoes", "volta"] },
    { id: "topo", component: "Hero", eyebrow: { text: "Rascunho 3 · aguardando aprovação", tone: "warning" }, title: "Bruno", subtitle: "Hoje, 16 de dezembro, às 14h", children: ["b_cenario", "b_data"], decorated: true },
    { id: "b_cenario", component: "Badge", text: "Aula individual", tone: "primary" },
    { id: "b_data", component: "Badge", text: "Data proposta", tone: "warning" },
    { id: "p_texto", component: "Panel", title: "Texto da aula", child: "m_texto" },
    { id: "m_texto", component: "Markdown", text: "Bruno chegou animado e escolheu a leitura compartilhada. Precisou de apoio para retomar a tarefa duas vezes." },
    { id: "p_falta", component: "Panel", title: "Faltou na narração", tone: "warning", child: "m_falta" },
    { id: "m_falta", component: "Markdown", text: "- A duração da aula.\n- O que aconteceu depois do jogo." },
    {
      id: "t_sinais", component: "Table", rows: { path: "/sinais" }, columns: [
        { key: "nome", label: "Sinal", role: "title" },
        { key: "resultado", label: "Resultado", format: "badge", role: "badge" },
        { key: "trecho", label: "Trecho", role: "quote" },
        { key: "fonte", label: "Fonte" },
      ],
    },
    { id: "p_funcoes", component: "Panel", title: "Comportamentos", tone: "info", child: "t_funcoes" },
    { id: "t_funcoes", component: "Table", rows: { path: "/funcoes" }, columns: [{ key: "nome", label: "Comportamento", role: "title" }, { key: "funcao", label: "Função", role: "detail" }] },
    { id: "volta", component: "Link", variant: "button", label: "Voltar ao painel", href: "/app/views/painel" },
  ],
  {
    sinais: [
      { nome: "Atenção sustentada", resultado: badge("12 min"), trecho: "engajou por cerca de 12 minutos na leitura", fonte: "observado" },
      { nome: "Comunicação", resultado: badge("2 pedidos"), trecho: "pediu o livro com palavras em duas ocasiões", fonte: "relatado" },
    ],
    funcoes: [{ nome: "Saiu da mesa durante a leitura", funcao: "Fuga da demanda" }],
  },
);

const ficha = (id: string) => ({ label: "Ficha", href: `/app/views/${id}` });

/** O primeiro com duas versões e um ponto sozinho; o segundo com uma série só, de nome igual ao título. */
const GRAFICOS = [
  { titulo: "Ritmo", rotulos: { v1: "versão 1", v2: "versão 2" }, linhas: [[7, null], [9, null], [null, 4], [null, null], [null, 5]].map(([v1, v2], n) => ({ data: `2026-11-${10 + n * 4}`, v1, v2 })) },
  { titulo: "Atenção", rotulos: { v: "Atenção" }, linhas: [4, 5, 4, 5].map((v, n) => ({ data: `2026-11-${10 + n * 5}`, v })) },
];

/** Com `datas`, o período é o pedido pela pessoa, e não um dos botões. */
export const PERIODO = (datas = false, graficos: object[] = GRAFICOS) =>
  tela(
    [
      { id: "root", component: "Column", children: ["topo", "kpis", "graficos", "p_barras", "p_aulas"] },
      { id: "topo", component: "Hero", title: "Evolução de", titleAccent: "Bruno", subtitle: "De 19/10/2026 a 18/12/2026", decorated: true, children: ["candura_params"] },
      {
        id: "candura_params", component: "ParamBar", params: [
          { name: "bloco", label: "Período", type: "integer", display: "chips", clears: ["de", "ate"], value: 0, options: ["Período em curso", "Anterior", "Dois atrás", "Três atrás"].map((label, value) => ({ label, value })) },
          { name: "de", label: "De", type: "date", value: datas ? "2026-10-19" : null },
          { name: "ate", label: "Até", type: "date", value: datas ? "2026-12-18" : null },
        ],
      },
      { id: "kpis", component: "Row", children: ["k_aulas", "k_faltas", "k_canceladas"] },
      { id: "k_aulas", component: "Stat", label: "Aulas registradas", value: 3 },
      { id: "k_faltas", component: "Stat", label: "Faltas", value: 1, tone: "warning" },
      { id: "k_canceladas", component: "Stat", label: "Canceladas", value: 1, tone: "neutral" },
      { id: "graficos", component: "List", children: { path: "/graficos", componentId: "g" } },
      { id: "g", component: "Chart", variant: "area", title: { path: "titulo" }, rows: { path: "linhas" }, x: "data", xFormat: "date", seriesLabels: { path: "rotulos" }, legend: true },
      { id: "p_barras", component: "Panel", title: "Ocorrências por aula", child: "g_barras" },
      { id: "g_barras", component: "Chart", variant: "bar", rows: { path: "/barras" }, x: "data", xFormat: "date", stacked: true, legend: true, seriesLabels: { path: "/rotulos" } },
      { id: "p_aulas", component: "Panel", title: "Aulas", child: "l_aulas" },
      { id: "l_aulas", component: "Timeline", items: { path: "/aulas" } },
    ],
    {
      graficos,
      rotulos: { a: "Pausa", b: "Pedido de ajuda" },
      barras: [1, 0, 2].map((a, n) => ({ data: `2026-11-${10 + n * 5}`, a, b: 2 - n })),
      aulas: [
        { at: "2026-12-15", title: "Aula dada", description: "Às 14:00", tone: "primary", link: ficha("a1") },
        { at: "2026-12-08", title: "Falta", description: "Às 14:00", tone: "warning", link: null },
        { at: "2026-12-01", title: "Aula dada", tone: "primary", link: ficha("a2") },
        { at: "2026-11-24", title: "Aula cancelada", description: "Às 9:00", tone: "neutral" },
        { at: "2026-11-17", title: "Aula dada", description: "Às 14:00", tone: "primary", link: ficha("a3") },
      ],
    },
  );

export const CAPA = tela(
  [
    { id: "root", component: "Column", children: ["capa"] },
    { id: "capa", component: "Hero", size: "cover", eyebrow: { text: "Boas-vindas", tone: "primary" }, title: "Seu painel de", titleAccent: "cada semana", subtitle: "O registro nasce da sua voz. Você revisa e aprova.", children: ["l_comecar", "l_guia"], decorated: true },
    { id: "l_comecar", component: "Link", variant: "button", label: "Começar", href: "/app/views/painel" },
    { id: "l_guia", component: "Link", variant: "inline", label: "Guia", href: "/app/views/guia" },
  ],
  {},
);

export const LINKS = (theme: Record<string, string>) =>
  tela(
    [
      { id: "root", component: "Column", children: ["solto", "recusado", "cartao", "tabela", "texto"] },
      { id: "solto", component: "Link", label: "Link na página", href: "/app/views/a" },
      { id: "recusado", component: "Link", label: "Link sem destino" },
      { id: "cartao", component: "Card", child: "no_cartao" },
      { id: "no_cartao", component: "Link", label: "Link no cartão", href: "/app/views/b" },
      { id: "tabela", component: "Table", rows: { path: "/linhas" }, columns: [{ key: "nome", label: "Aluno" }, { key: "abrir", label: "Ação", format: "link" }] },
      { id: "texto", component: "Markdown", text: "Leia o [guia](/app/views/guia)." },
    ],
    { linhas: [{ nome: "Ana", abrir: { label: "Link na tabela", href: "/app/views/c" } }] },
    theme,
  );

export const LISTAS = tela(
  [
    { id: "root", component: "Column", children: ["p_falta", "p_chips", "fora"] },
    { id: "p_falta", component: "Panel", title: "Faltou na narração", tone: "warning", child: "l_falta" },
    { id: "l_falta", component: "List", children: { path: "/faltas", componentId: "falta" } },
    { id: "falta", component: "Text", text: { path: "." } },
    { id: "p_chips", component: "Panel", title: "Sinais", child: "l_chips" },
    { id: "l_chips", component: "List", children: { path: "/faltas", componentId: "chip" } },
    { id: "chip", component: "Badge", text: { path: "." } },
    { id: "fora", component: "List", children: { path: "/faltas", componentId: "falta" } },
  ],
  { faltas: ["a duração da aula", "o que aconteceu depois do jogo, e quem mais estava na sala quando a atividade terminou"] },
);

const ENDERECO = `https://exemplo.org/${"caminho_sem_espaco_".repeat(8)}`;
const COLUNAS = ["Antecedente", "Comportamento", "Consequência observada", "Duração aproximada"];
const VALORES = ["pediu o brinquedo", "levantou da mesa", "retomou com apoio", "doze minutos"];
const linha = (celulas: string[]) => `| ${celulas.join(" | ")} |`;

export const LARGA = tela(
  [
    { id: "root", component: "Column", children: ["topo", "p_texto", "p_endereco", "solto", "t_larga", "kpis", "semana", "tempo", "grafico", "etiqueta", "l_texto", "l_botao", "l_cartao"] },
    { id: "topo", component: "Hero", title: "Bruno", subtitle: ENDERECO, decorated: true },
    { id: "p_texto", component: "Panel", title: "Texto da aula", child: "m_texto" },
    { id: "m_texto", component: "Markdown", text: [linha(COLUNAS), linha(COLUNAS.map(() => "---")), linha(VALORES)].join("\n") },
    { id: "p_endereco", component: "Panel", title: "Referência", child: "m_endereco" },
    { id: "m_endereco", component: "Markdown", text: `Leia ${ENDERECO}\n\n- ${ENDERECO}` },
    { id: "solto", component: "Text", text: ENDERECO },
    { id: "t_larga", component: "Table", rows: { path: "/linhas" }, columns: COLUNAS.map((label, i) => ({ key: `c${i}`, label })) },
    { id: "kpis", component: "Row", children: ["k_valor", "k_legenda"] },
    { id: "k_valor", component: "Stat", label: "Horas no período todo", value: "1.234 de 10.000", format: "text", progress: 0.1 },
    { id: "k_legenda", component: "Stat", label: "Referência", value: 3, caption: ENDERECO },
    { id: "semana", component: "WeekGrid", title: "Agenda", days: { path: "/dias" }, statuses: [{ value: "a", label: "Agendado" }] },
    { id: "tempo", component: "Timeline", items: [{ at: "2026-12-16", title: ENDERECO, description: ENDERECO, bullets: [ENDERECO] }] },
    { id: "grafico", component: "Chart", variant: "bar", title: "Aulas", rows: { path: "/aulas" }, x: "mes", y: "total" },
    { id: "etiqueta", component: "Badge", text: "Uma etiqueta comprida, com mais palavras do que cabem numa linha do celular" },
    { id: "l_texto", component: "Link", label: ENDERECO, href: "/app/views/a" },
    { id: "l_botao", component: "Link", variant: "button", label: ENDERECO, href: "/app/views/a" },
    { id: "l_cartao", component: "Link", variant: "card", label: "Referência", description: ENDERECO, href: "/app/views/a" },
  ],
  {
    linhas: [Object.fromEntries(VALORES.map((valor, i) => [`c${i}`, valor]))],
    dias: ["Segunda", "Terça"].map((label) => ({ label, slots: [{ time: "08:00", status: "a", label: "Maximiliana-Constantinopla" }] })),
    aulas: ["outubro", "novembro", "dezembro"].map((mes, i) => ({ mes, total: i + 3 })),
  },
);

export const TITULOS = tela(
  [
    { id: "root", component: "Column", children: ["topo", "p"] },
    { id: "topo", component: "Hero", title: "Bruno" },
    { id: "p", component: "Panel", title: "Texto da aula", child: "m" },
    { id: "m", component: "Markdown", text: "# Registro da aula\n\nTexto.\n\n## Atividades\n\n- leitura\n- jogo\n\n1. um\n2. dois" },
  ],
  {},
);
