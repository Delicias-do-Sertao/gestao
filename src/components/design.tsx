/**
 * Peças do design da marca (o logo fica em marca.tsx) (creme, laranja, letreiro Londrina, bordas grossas), usadas nas páginas
 * Receita x Custo, Quando a loja vende, Curva ABC, Custos e Saúde dos dados.
 * Dentro de <Pagina>, a classe .marca troca as cores do tema (globals.css), então .campo, .botao-*
 * e utilitários como text-apagado e border-linha já saem nas cores da marca.
 */

export const TH = "larga bg-[#FFB31E] p-3.5 text-[13px] font-extrabold tracking-[0.1em]";
export const TD = "border-b border-[#EBC58F] px-3.5 py-3";
export const TF = "bg-[#2A1601] p-3.5 font-extrabold text-[#FFEED9]";
export const VERDE = "text-[#08703F]";
export const VERMELHO = "text-[#C62828]";

export function Pagina({ children }: { children: React.ReactNode }) {
  return (
    <div className="marca flex-1 bg-[#FFEED9] text-[#2A1601]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">{children}</div>
    </div>
  );
}

/** Sobretítulo, título em duas faixas (amarela e laranja), texto de apoio e controles à direita. */
export function Titulo({ sobre, linha1, linha2, children, texto }: { sobre: string; linha1: string; linha2: string; texto?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="larga mb-3 text-[13px] font-medium tracking-[0.28em] text-[#6B4A2E]">{sobre}</p>
        <h1 className="font-letreiro text-[44px] uppercase leading-[0.95] sm:text-[64px]">
          <span className="inline-block bg-[#FFB31E] px-4 py-1.5">{linha1}</span>
          <br />
          <span className="inline-block bg-[#B8400A] px-4 py-1.5 text-[#FFEED9]">{linha2}</span>
        </h1>
        {texto && <p className="mt-4 max-w-[760px] text-xl">{texto}</p>}
      </div>
      {children}
    </div>
  );
}

export function Cartoes({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={rotulo} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {children}
    </section>
  );
}

/** Cartão de número. destaque = fundo amarelo; alerta = borda vermelha. */
export function Cartao({
  rotulo,
  valor,
  children,
  destaque = false,
  alerta = false,
  cor = "",
}: {
  rotulo: string;
  valor: string;
  children?: React.ReactNode;
  destaque?: boolean;
  alerta?: boolean;
  cor?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-1.5 border-[3px] px-[22px] py-5 ${alerta ? "border-[#C62828]" : "border-[#2A1601]"} ${destaque ? "bg-[#FFB31E]" : "bg-[#FFF7EC]"}`}
    >
      <p className={`larga text-[13px] font-extrabold tracking-[0.12em] ${alerta ? "text-[#C62828]" : ""}`}>{rotulo}</p>
      <p className={`num truncate text-[34px] font-extrabold leading-tight ${cor}`} title={valor}>
        {valor}
      </p>
      {children && <p className="text-base">{children}</p>}
    </div>
  );
}

/** Bloco com borda grossa e título em letreiro. */
export function Painel({ titulo, children, extra, escuro = false, id }: { titulo: React.ReactNode; children: React.ReactNode; extra?: React.ReactNode; escuro?: boolean; id?: string }) {
  return (
    <section
      aria-labelledby={id}
      className={`flex flex-col gap-4 p-5 sm:p-6 ${escuro ? "bg-[#2A1601] text-[#FFEED9]" : "border-[3px] border-[#2A1601] bg-[#FFF7EC]"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
          {titulo}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Caixa de tabela: borda grossa e rolagem lateral no celular. */
export function CaixaTabela({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto border-[3px] border-[#2A1601] bg-[#FFF7EC]">{children}</div>;
}
