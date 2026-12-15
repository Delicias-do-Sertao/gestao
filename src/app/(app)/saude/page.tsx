import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hojeNatal, reaisCentavos } from "@/lib/financas";
import { dataBr, inteiro, porcento, reais } from "@/lib/formato";
import { CaixaTabela, Cartao, Cartoes, Pagina, TD, TH, Titulo, VERMELHO } from "@/components/design";
import { lerTudo } from "@/lib/paginar";

export const metadata: Metadata = { title: "Saúde dos dados" };

type Alerta = {
  codigo: string;
  descricao: string;
  grupo: string | null;
  ativo: boolean;
  qtd: number | null;
  preco_custo: number | null;
  preco_venda: number | null;
  ultima_venda: string | null;
  estoque_negativo: boolean;
  sem_grupo: boolean;
  sem_custo: boolean;
  custo_acima_venda: boolean;
};
type Ignorado = { codigo: string; descricao: string; ativo: boolean; motivo: "nunca_vendeu" | "venda_irrelevante"; qtd: number | null; preco_custo: number | null; vendido: number; ultima_venda: string | null };
type Conta = { id: number; fornecedor: string | null; documento: string | null; emissao: string | null; vencimento: string | null; valor: number };

const LIMITE = 30;

function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}
const num = (n: number | null, casas = 0) => (n === null ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas }));

export default async function SaudePage() {
  await exigirFinancas();
  const supabase = await createClient();
  const hoje = hojeNatal();
  const hojeIso = `${hoje.mes.slice(0, 8)}${String(hoje.dia).padStart(2, "0")}`;
  const anoAtual = Number(hoje.mes.slice(0, 4));

  const [{ data: carga }, alertasRaw, contasRaw, produtosAno, ignoradosRaw] = await Promise.all([
    supabase.from("gdoor_cargas").select("backup_ate, carregado_em, produtos_total, produtos_ativos, vendas_total, vendas_com_cliente").order("backup_ate", { ascending: false }).limit(1).maybeSingle(),
    lerTudo((de, ate) => supabase.from("gdoor_cadastro_alertas").select("*").order("codigo").range(de, ate)),
    lerTudo((de, ate) => supabase.from("gdoor_pagar_abertos").select("id, fornecedor, documento, emissao, vencimento, valor").order("id").range(de, ate)),
    lerTudo((de, ate) =>
      supabase.from("gdoor_produtos_ano").select("ano, codigo, descricao, grupo, valor, custo, qtd, und").gte("ano", anoAtual - 1).order("ano").order("codigo").range(de, ate),
    ),
    lerTudo((de, ate) =>
      supabase.from("gdoor_produtos_ignorados").select("codigo, descricao, ativo, motivo, qtd, preco_custo, vendido, ultima_venda").order("codigo").range(de, ate),
    ),
  ]);

  if (!carga) {
    return (
      <Pagina>
        <Titulo sobre="Governança" linha1="Saúde" linha2="dos dados" />
        <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">
          Ainda não há carga do Gdoor. Rode a carga (veja o CLAUDE.md do projeto).
        </p>
      </Pagina>
    );
  }

  const alertas = alertasRaw as Alerta[];
  const ativos = alertas.filter((a) => a.ativo);
  const contas = (contasRaw as Conta[]).map((c) => ({ ...c, valor: Number(c.valor) }));
  const backupAte = String(carga.backup_ate);
  const atraso = diasEntre(backupAte, hojeIso);

  const negativos = ativos.filter((a) => a.estoque_negativo).sort((a, b) => Number(a.qtd) - Number(b.qtd));
  const semGrupo = ativos.filter((a) => a.sem_grupo).sort((a, b) => (b.ultima_venda ?? "").localeCompare(a.ultima_venda ?? ""));
  const semCusto = ativos.filter((a) => a.sem_custo).sort((a, b) => (b.ultima_venda ?? "").localeCompare(a.ultima_venda ?? ""));
  const custoAcima = ativos.filter((a) => a.custo_acima_venda);

  // Vendidos abaixo do custo no ano mais recente com dados.
  const anoVendas = Math.max(...produtosAno.map((p) => p.ano), 0);
  const abaixo = produtosAno
    .filter((p) => p.ano === anoVendas && Number(p.custo) > Number(p.valor) && Number(p.valor) > 0)
    .map((p) => ({ ...p, valor: Number(p.valor), custo: Number(p.custo), perda: Number(p.custo) - Number(p.valor) }))
    .sort((a, b) => b.perda - a.perda);

  const totalContas = contas.reduce((s, c) => s + c.valor, 0);
  const ultimaConta = contas.map((c) => c.emissao ?? "").sort().at(-1) ?? null;
  const porFornecedor = [...contas.reduce((m, c) => m.set(c.fornecedor ?? "Sem fornecedor", (m.get(c.fornecedor ?? "Sem fornecedor") ?? 0) + c.valor), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]);

  // Cadastro que não conta (regra na carga): nunca vendeu desde o começo dos dados, ou vendeu menos de R$ 50 e parou há 180 dias.
  const ignorados = (ignoradosRaw as Ignorado[]).map((p) => {
    const qtd = Number(p.qtd ?? 0);
    return { ...p, qtd, vendido: Number(p.vendido), parado: qtd > 0 ? qtd * Number(p.preco_custo ?? 0) : 0 };
  });
  const nuncaVendeu = ignorados.filter((p) => p.motivo === "nunca_vendeu");
  const fantasma = nuncaVendeu.filter((p) => p.qtd > 0).sort((a, b) => b.parado - a.parado);
  const irrelevantes = ignorados.filter((p) => p.motivo === "venda_irrelevante").sort((a, b) => a.vendido - b.vendido);
  const valorFantasma = fantasma.reduce((s, p) => s + p.parado, 0);
  const listaIgnorados = [...fantasma, ...irrelevantes, ...nuncaVendeu.filter((p) => p.qtd <= 0)];

  const semCliente = carga.vendas_total - carga.vendas_com_cliente;

  return (
    <Pagina>
      <Titulo
        sobre={`Governança · backup de ${dataBr(backupAte)}`}
        linha1="Saúde"
        linha2="dos dados"
        texto={`O que precisa de arrumação no Gdoor para os números do painel ficarem confiáveis. Contam só os produtos ativos (${inteiro(carga.produtos_ativos)} de ${inteiro(carga.produtos_total)}).`}
      />

      <Cartoes rotulo="Resumo da saúde dos dados">
        <Cartao rotulo="Dados até" valor={dataBr(backupAte)} destaque={atraso <= 7} alerta={atraso > 31} cor={atraso > 31 ? VERMELHO : ""}>
          {atraso > 7 ? `${inteiro(atraso)} dias sem atualizar` : "Atualizado"}
        </Cartao>
        <Cartao rotulo="Estoque negativo" valor={`${inteiro(negativos.length)} produtos`} alerta={negativos.length > 0}>
          Vendeu mais do que deu entrada
        </Cartao>
        <Cartao rotulo="Sem grupo" valor={`${inteiro(semGrupo.length)} produtos`} alerta={semGrupo.length > 0}>
          Ficam fora da análise por grupo
        </Cartao>
        <Cartao rotulo="Cadastro que não conta" valor={`${inteiro(ignorados.length)} produtos`} alerta={fantasma.length > 0}>
          {fantasma.length ? `${reais(valorFantasma)} em estoque que não gira` : "Fora do painel"}
        </Cartao>
      </Cartoes>

      <ol className="flex flex-col gap-6">
        <Item
          n={1}
          titulo={atraso > 7 ? "Atualizar o backup" : "Backup em dia"}
          resumo={
            atraso > 7
              ? `O painel mostra vendas só até ${dataBr(backupAte)}, há ${inteiro(atraso)} dias. Traga um backup novo do Gdoor e rode a carga (passo a passo no CLAUDE.md).`
              : `As vendas vão até ${dataBr(backupAte)}.`
          }
        />

        <Item
          n={2}
          titulo="Cadastro que não conta"
          resumo={
            ignorados.length
              ? `${inteiro(ignorados.length)} produtos ficam fora do painel (produtos, curva ABC e os alertas abaixo). ${inteiro(nuncaVendeu.length)} nunca venderam desde que os dados começam, a maioria vinda do sistema antigo. Desses, ${inteiro(fantasma.length)} ainda aparecem com estoque, ${reais(valorFantasma)} a preço de custo: provavelmente estoque que não existe mais. Outros ${inteiro(irrelevantes.length)} venderam menos de R$ 50 no total e estão parados há mais de 180 dias (${reais(irrelevantes.reduce((s, p) => s + p.vendido, 0))} somados). Vale inativar no Gdoor e zerar o estoque dos que não existem. A lista é refeita a cada carga: se um produto voltar a vender, volta para o painel sozinho.`
              : "Nenhum produto fora do painel."
          }
        >
          {ignorados.length > 0 && (
            <Tabela
              cabecalho={["Produto", "Motivo", "Estoque", "Parado a custo", "Vendido"]}
              linhas={listaIgnorados.map((p) => [
                p.descricao + (p.ativo ? "" : " (inativo)"),
                p.motivo === "nunca_vendeu" ? "Nunca vendeu" : `Vendeu pouco, parado desde ${p.ultima_venda ? dataBr(p.ultima_venda) : "—"}`,
                num(p.qtd, 3),
                p.parado ? reais(p.parado) : "—",
                p.vendido ? reaisCentavos(p.vendido) : "—",
              ])}
              direita={[2, 3, 4]}
            />
          )}
        </Item>

        <Item
          n={3}
          titulo="Estoque negativo"
          resumo={`${inteiro(negativos.length)} produtos ativos estão com estoque abaixo de zero. Isso acontece quando a mercadoria chega sem nota de entrada lançada no Gdoor. Enquanto for assim, o estoque e o valor parado em estoque não valem.`}
        >
          <Tabela
            cabecalho={["Produto", "Grupo", "Estoque", "Última venda"]}
            linhas={negativos.map((a) => [a.descricao, a.grupo ?? "—", num(a.qtd, 3), a.ultima_venda ? dataBr(a.ultima_venda) : "—"])}
            direita={[2, 3]}
          />
        </Item>

        <Item
          n={4}
          titulo="Produtos sem grupo"
          resumo={`${inteiro(semGrupo.length)} produtos ativos não têm grupo. Nas vendas, eles aparecem como "Sem grupo" e escondem o peso real de cada categoria. Primeiro os vendidos mais recentemente.`}
        >
          <Tabela
            cabecalho={["Produto", "Código", "Última venda"]}
            linhas={semGrupo.map((a) => [a.descricao, a.codigo, a.ultima_venda ? dataBr(a.ultima_venda) : "—"])}
            direita={[2]}
          />
        </Item>

        <Item
          n={5}
          titulo={`Vendidos abaixo do custo em ${anoVendas}`}
          resumo={
            abaixo.length
              ? `${abaixo.length} produtos saíram por menos do que o custo cadastrado, ${reais(abaixo.reduce((s, p) => s + p.perda, 0))} no total. Ou o preço está errado, ou o custo está.`
              : "Nenhum produto foi vendido abaixo do custo cadastrado."
          }
        >
          {abaixo.length > 0 && (
            <Tabela
              cabecalho={["Produto", "Vendido", "Custo", "Diferença"]}
              linhas={abaixo.map((p) => [p.descricao, reais(p.valor), reais(p.custo), "−" + reaisCentavos(p.perda)])}
              direita={[1, 2, 3]}
            />
          )}
        </Item>

        <Item
          n={6}
          titulo="Custo maior que o preço de venda, ou sem custo"
          resumo={`No cadastro, ${inteiro(custoAcima.length)} produtos ativos têm custo maior que o preço de venda e ${inteiro(semCusto.length)} não têm custo. Sem custo certo, a margem estimada da página Produtos fica incompleta.`}
        >
          <Tabela
            cabecalho={["Produto", "Problema", "Custo", "Preço de venda"]}
            linhas={[...custoAcima, ...semCusto].map((a) => [
              a.descricao,
              a.custo_acima_venda ? "Custo acima da venda" : "Sem custo",
              a.preco_custo ? reaisCentavos(Number(a.preco_custo)) : "—",
              a.preco_venda ? reaisCentavos(Number(a.preco_venda)) : "—",
            ])}
            direita={[2, 3]}
          />
        </Item>

        <Item
          n={7}
          titulo="Contas a pagar abandonadas"
          resumo={
            contas.length
              ? `${inteiro(contas.length)} contas (${reais(totalContas)}) foram lançadas no Gdoor e nunca baixadas. A última é de ${ultimaConta ? dataBr(ultimaConta) : "—"}: o contas a pagar parece ter parado de ser usado. Ou volta a usar e dá baixa no que já foi pago, ou as despesas entram por outro caminho no painel.`
              : "Nenhuma conta a pagar em aberto."
          }
        >
          {contas.length > 0 && (
            <Tabela
              cabecalho={["Fornecedor", "Em aberto", "% do total"]}
              linhas={porFornecedor.map(([f, v]) => [f, reais(v), porcento(v, totalContas)])}
              direita={[1, 2]}
            />
          )}
        </Item>

        <Item
          n={8}
          titulo="Vendas sem cliente"
          resumo={`${porcento(semCliente, carga.vendas_total, 0)} das vendas (${inteiro(semCliente)} de ${inteiro(carga.vendas_total)}) saem como consumidor não identificado. Sem cliente na venda não dá para saber quem volta, quem sumiu nem fazer fidelidade. Vale pedir o CPF ou telefone pelo menos nas vendas por WhatsApp e entrega.`}
        />

        <Item
          n={9}
          titulo="Forma de pagamento não registrada"
          resumo="No backup, nenhuma venda tem a forma de pagamento gravada (dinheiro, Pix, cartão) e o caixa do Gdoor está vazio. Sem isso não dá para conferir o caixa nem calcular a taxa das maquininhas."
        />
      </ol>
    </Pagina>
  );
}

function Item({ n, titulo, resumo, children }: { n: number; titulo: string; resumo: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-4 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
      <h2 className="flex items-baseline gap-3 font-letreiro text-[28px] uppercase leading-none sm:text-[32px]">
        <span className="num inline-block shrink-0 bg-[#2A1601] px-2.5 py-1 text-[22px] text-[#FFB31E]">{n}</span>
        {titulo}
      </h2>
      <p className="max-w-[80ch] text-[17px]">{resumo}</p>
      {children}
    </li>
  );
}

/** Tabela com as primeiras linhas e o resto num "ver todos". */
function Tabela({ cabecalho, linhas, direita = [] }: { cabecalho: string[]; linhas: string[][]; direita?: number[] }) {
  if (!linhas.length) return null;
  const tabela = (ls: string[][]) => (
    <CaixaTabela>
      <table className="num w-full min-w-[600px] border-separate border-spacing-0 text-base">
        <thead>
          <tr>
            {cabecalho.map((c, j) => (
              <th key={c} scope="col" className={`${TH} ${direita.includes(j) ? "text-right" : "text-left"}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ls.map((l, i) => {
            const b = i === ls.length - 1 ? "border-b-0" : "";
            return (
              <tr key={i}>
                {l.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className={`${TD} ${b} text-left font-extrabold`}>
                      {c}
                    </th>
                  ) : (
                    <td key={j} className={`${TD} ${b} ${direita.includes(j) ? "text-right" : ""}`}>
                      {c}
                    </td>
                  ),
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </CaixaTabela>
  );
  if (linhas.length <= LIMITE) return tabela(linhas);
  return (
    <details className="group">
      <summary className="larga mb-3 inline-flex min-h-11 cursor-pointer list-none items-center bg-[#2A1601] px-4 text-[13px] font-extrabold tracking-[0.1em] text-[#FFEED9] hover:bg-[#B8400A]">
        <span className="group-open:hidden">Ver a lista ({inteiro(linhas.length)})</span>
        <span className="hidden group-open:inline">Esconder a lista</span>
      </summary>
      {tabela(linhas)}
    </details>
  );
}
