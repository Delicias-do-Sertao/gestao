import Link from "next/link";
import type { ReactNode } from "react";
import { ROTULO_PRIORIDADE, ROTULO_STATUS, PRIORIDADES, STATUS_ACAO } from "@/lib/areas";

export function Cabecalho({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-linha px-5 pb-6 pt-8 lg:px-10">
      <div className="min-w-0">
        <h1 className="font-titulo text-3xl leading-tight">{titulo}</h1>
        {descricao && <p className="mt-2 max-w-2xl text-apagado">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}

const COR_PRIORIDADE: Record<(typeof PRIORIDADES)[number], string> = {
  urgente: "bg-alerta/15 text-alerta border-alerta/40",
  alta: "bg-laranja/15 text-laranja border-laranja/40",
  media: "bg-ambar/10 text-ambar border-ambar/30",
  baixa: "bg-placa-2 text-apagado border-linha",
};

export function SeloPrioridade({ p }: { p: (typeof PRIORIDADES)[number] }) {
  return <span className={`inline-flex rounded border px-1.5 py-0.5 text-xs font-bold ${COR_PRIORIDADE[p]}`}>{ROTULO_PRIORIDADE[p]}</span>;
}

const COR_STATUS: Record<(typeof STATUS_ACAO)[number], string> = {
  proposta: "text-ambar",
  aprovada: "text-laranja",
  em_andamento: "text-sky-300",
  concluida: "text-cacto",
  descartada: "text-apagado line-through",
};

export function SeloStatus({ s }: { s: (typeof STATUS_ACAO)[number] }) {
  return <span className={`text-sm font-semibold ${COR_STATUS[s]}`}>{ROTULO_STATUS[s]}</span>;
}

export function Vazio({ children, acao }: { children: ReactNode; acao?: { href: string; rotulo: string } }) {
  return (
    <div className="rounded-md border border-dashed border-linha px-5 py-8 text-center text-apagado">
      <p>{children}</p>
      {acao && (
        <Link href={acao.href} className="botao-pequeno mt-4">
          {acao.rotulo}
        </Link>
      )}
    </div>
  );
}

export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return "";
  // Datas puras (AAAA-MM-DD) seriam lidas como meia-noite UTC e cairiam no dia anterior em Natal.
  const data = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00-03:00`) : new Date(iso);
  return data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short" });
}
