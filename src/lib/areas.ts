export const AREAS = ["comercial", "operacional", "financeiro", "estrategico"] as const;
export type Area = (typeof AREAS)[number];

export type NivelAcesso = "nenhum" | "leitura" | "edicao";
export type Papel = "admin" | "gestor" | "colaborador";

export interface AreaInfo {
  id: Area;
  nome: string;
  especialista: string;
  resumo: string;
  foco: string[];
  sugestoes: string[];
}

export const AREA_INFO: Record<Area, AreaInfo> = {
  comercial: {
    id: "comercial",
    nome: "Comercial",
    especialista: "Especialista Comercial",
    resumo: "Vendas, clientes, marketing digital, mix de produtos e concorrência.",
    foco: [
      "Estratégias de vendas e conversão",
      "Captação, relacionamento e fidelização de clientes",
      "Público-alvo e comportamento do consumidor",
      "Marketing, Instagram, WhatsApp e presença digital",
      "Produtos, mix de vendas, ticket médio e precificação comercial",
      "Análise da concorrência e posicionamento de mercado",
    ],
    sugestoes: [
      "O que devo postar no Instagram esta semana?",
      "Como aumentar o ticket médio no balcão?",
      "Monte uma campanha para recuperar clientes que sumiram.",
    ],
  },
  operacional: {
    id: "operacional",
    nome: "Operacional",
    especialista: "Especialista Operacional",
    resumo: "Processos, estoque, compras, fornecedores, atendimento e automações.",
    foco: [
      "Organização e eficiência dos processos internos",
      "Gestão de estoque, compras e fornecedores",
      "Atendimento e experiência do cliente",
      "Identificação de gargalos e atividades manuais",
      "Avaliação da necessidade de sistemas, ferramentas e automações",
      "Padronização de processos e melhoria da produtividade",
    ],
    sugestoes: [
      "Quais tarefas do meu pai podem sair das mãos dele primeiro?",
      "Desenhe o processo ideal de um pedido pelo WhatsApp.",
      "Como controlar o estoque sem trocar o Gdoor?",
    ],
  },
  financeiro: {
    id: "financeiro",
    nome: "Financeiro",
    especialista: "Especialista Financeiro",
    resumo: "Faturamento, custos, margens, fluxo de caixa e precificação.",
    foco: [
      "Análise de faturamento, custos e despesas",
      "Margem de contribuição e lucratividade",
      "Fluxo de caixa e capital de giro",
      "Precificação e rentabilidade dos produtos",
      "Controle financeiro e planejamento",
      "Identificação de desperdícios e oportunidades de redução de custos",
    ],
    sugestoes: [
      "Quais números eu preciso levantar primeiro?",
      "Como calcular a margem de contribuição do queijo de coalho?",
      "Monte uma planilha simples de fluxo de caixa para a loja.",
    ],
  },
  estrategico: {
    id: "estrategico",
    nome: "Estratégico",
    especialista: "Especialista Estratégico",
    resumo: "Diagnóstico geral, metas, KPIs, investimentos, riscos e crescimento.",
    foco: [
      "Diagnóstico geral do negócio",
      "Análise de mercado e identificação de oportunidades",
      "Planejamento de crescimento e expansão",
      "Posicionamento competitivo e diferenciação",
      "Definição de objetivos, metas e indicadores (KPIs)",
      "Avaliação de investimentos e tomada de decisões",
      "Identificação de riscos e oportunidades de longo prazo",
    ],
    sugestoes: [
      "Quais devem ser as 3 prioridades do próximo trimestre?",
      "Vale a pena abrir uma segunda loja ou vender online primeiro?",
      "Quais KPIs devemos acompanhar todo mês?",
    ],
  },
};

export function isArea(v: string): v is Area {
  return (AREAS as readonly string[]).includes(v);
}

export const PRIORIDADES = ["urgente", "alta", "media", "baixa"] as const;
export const STATUS_ACAO = ["proposta", "aprovada", "em_andamento", "concluida", "descartada"] as const;

export const ROTULO_PRIORIDADE: Record<(typeof PRIORIDADES)[number], string> = {
  urgente: "Urgente",
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

export const ROTULO_STATUS: Record<(typeof STATUS_ACAO)[number], string> = {
  proposta: "Proposta",
  aprovada: "Aprovada",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  descartada: "Descartada",
};
