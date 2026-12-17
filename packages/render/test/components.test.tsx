// Cada surface de exemplo do catálogo desenha no jsdom com o catálogo Candura: o conteúdo de cada componente aparece
// com os dados do modelo (Basic como Custom Elements, componentes de dados em React).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CanduraSurface, CanduraView, ViewRequestError } from "../src";

const EXAMPLES = resolve(dirname(fileURLToPath(import.meta.url)), "../../../catalog/candura/v1/examples");
const example = (name: string) => JSON.parse(readFileSync(resolve(EXAMPLES, `${name}.json`), "utf-8")) as Record<string, unknown>[];
const ORIGINS = ["https://app.bodystrength.dev"];

async function texto(name: string): Promise<string> {
  const { container } = render(<CanduraSurface messages={example(name)} allowedOrigins={ORIGINS} />);
  await waitFor(() => expect((container.textContent ?? "").trim().length).toBeGreaterThan(0));
  return container.textContent ?? "";
}

describe("componentes de dados nos exemplos do catálogo", () => {
  it.each([
    ["Badge", ["Arquivado", "Em foco", "Adaptativo"]],
    ["Chart", ["Carga máxima por semana", "Adesão semanal", "Evolução de comportamentos"]],
    ["Hero", ["Boas-vindas", "Seu painel de cada semana", "Turma da manhã, de 05/10 a 11/10", "Em dia", "Começar", "Guia"]],
    ["Link", ["Relatórios publicados", "Evolução da Ana"]],
    ["Message", ["Você diz", "Mensagem de voz, 1:20", "a turma leu duas páginas", "Você recebe", "Resumo 1"]],
    ["RichText", ["O resumo é seu.", "saiu: quarenta", "entrou: trinta minutos", "Leu <b>duas</b> páginas.", "/resumo"]],
    ["Steps", ["Passo 1 de 3", "Pular", "Você anota", "Ver um exemplo", "nome do aluno", "Tudo pronto.", "Abrir o painel"]],
    ["Markdown", ["Adesão = execuções concluídas", "Fichas arquivadas não entram na média."]],
    ["Panel", ["Olá, Ana", "32 de 50", "Esperando você", "Treino B - Costas", "Em preparo", "Conheça o painel"]],
    ["ParamBar", ["Período", "26 semanas", "Paciente *", "Escolha um paciente para ver o relatório."]],
    ["Stat", ["Adesão média", "62,9%", "▲ +3.1 pp", "35.400 kg"]],
    ["Table", ["Aluno", "Ana", "81,3%", "24/10/2026", "INTERMEDIARIO"]],
    ["Timeline", ["24/10/2026", "Treino A - Peito e Tríceps", "1 omitido: Crucifixo"]],
    ["WeekGrid", ["Agenda semanal · 5 horário(s) ocupado(s)", "Segunda", "Lucas", "Livre"]],
  ])("%s", async (name, esperados) => {
    const conteudo = await texto(name);
    for (const esperado of esperados) expect(conteudo).toContain(esperado);
  });

  it("aplica o tema do createSurface como variáveis CSS", () => {
    const { container } = render(<CanduraSurface messages={example("Stat")} />);
    const surface = container.querySelector<HTMLElement>(".cd-surface")!;
    expect(surface.style.getPropertyValue("--cd-primary")).toBe("#ff7f6e");
    expect(surface.style.getPropertyValue("--cd-radius")).toBe("8px");
  });

  it("links só para origens permitidas", async () => {
    const { container } = render(<CanduraSurface messages={example("Table")} allowedOrigins={[]} />);
    await waitFor(() => expect(container.textContent).toContain("Ana"));
    expect(container.querySelectorAll("a.cd-link")).toHaveLength(0);
  });

  it("ParamBar pede os parâmetros escolhidos (novo GET, sem ação)", async () => {
    const pedidos: unknown[] = [];
    render(<CanduraSurface messages={example("ParamBar")} onParams={(p) => pedidos.push(p)} />);
    const [periodo] = await screen.findAllByLabelText(/Período/);
    fireEvent.change(periodo!, { target: { value: "12" } });
    expect(pedidos.at(-1)).toMatchObject({ semanas: 12 });
  });

  it("badge sem valor mostra o traço, sem pílula vazia", async () => {
    const mensagens = example("Table").map((m) => structuredClone(m));
    const modelo = mensagens.find((m) => "updateDataModel" in m) as { updateDataModel: { value: Record<string, unknown[]> } };
    const [chave, linhas] = Object.entries(modelo.updateDataModel.value).find(([, v]) => Array.isArray(v))!;
    const primeira = linhas[0] as Record<string, unknown>;
    const colunas = (mensagens.find((m) => "updateComponents" in m) as { updateComponents: { components: { component: string; columns?: { key: string; format?: string }[] }[] } })
      .updateComponents.components.find((c) => c.component === "Table")!.columns!;
    const vazias = Object.fromEntries(colunas.filter((c) => c.format === "badge").map((c) => [c.key, null]));
    modelo.updateDataModel.value[chave] = [{ ...primeira, ...vazias }];
    const { container } = render(<CanduraSurface messages={mensagens} allowedOrigins={ORIGINS} />);
    await waitFor(() => expect(container.textContent).toContain("—"));
    expect(container.querySelectorAll(".cd-badge")).toHaveLength(0);
  });

  it("surface sem createSurface", () => {
    render(<CanduraSurface messages={[]} />);
    expect(screen.getByText("Surface sem createSurface.")).toBeTruthy();
  });
});

describe("CanduraView", () => {
  const nao = (async () => new Response('{"detail":"Não encontrado."}', { status: 404 })) as typeof fetch;
  const falha = (async () => new Response("x", { status: 500, statusText: "Internal Server Error" })) as typeof fetch;
  const fixa = (erro: Error) => (erro instanceof ViewRequestError && erro.status === 404 ? <p>página fixa</p> : undefined);

  it("o erro vai ao renderError; sem ele, ou com undefined, a mensagem", async () => {
    render(<CanduraView url="/v" fetch={nao} renderError={fixa} />);
    expect(await screen.findByText("página fixa")).toBeTruthy();
    render(<CanduraView url="/v" fetch={falha} renderError={fixa} />);
    expect((await screen.findByRole("alert")).textContent).toContain("(500)");
  });

  it("sem renderError, a mensagem do 404", async () => {
    render(<CanduraView url="/v" fetch={nao} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Não encontrado.");
  });
});
