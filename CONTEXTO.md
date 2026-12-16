# Delícias do Sertão — contexto do projeto

Resumo para continuar o trabalho em outra conversa ou ferramenta. Atualizado em 09/12/2026.

## A empresa

- **Delícias do Sertão — Produtos Regionais**. Av. São Miguel dos Caribés, 23, Neópolis, Natal/RN. Desde 2005.
- Vende produtos do sertão do RN: queijo de coalho, queijo de manteiga, nata, manteiga da terra, carne de sol, carneiro, linguiça, fígado, feijão da terra, bolacha copinha, rapadura, doces e kits de presente.
- **Queijeira do Neto** é o fornecedor de queijo que mais vende. Também há produtos de Jucurutu (RN).
- Equipe: o dono e 2 funcionários. PDV: **Gdoor** (sem API; exportar CSV/Excel).
- Vendas no balcão e pelo WhatsApp **(84) 99969-5062**, com entrega por motoboy. Instagram **@deliciasdosertao.br**.
- Público: majoritariamente mais velho, compra por confiança. Precisa de textos grandes e alto contraste.
- Números da empresa (faturamento, custos, retirada) ficam só no Supabase e no computador do dono, nunca neste repositório (ele é público).

## Decisões já tomadas

- A agência de Instagram foi cancelada.
- O WhatsApp será automatizado, nunca com ferramenta não oficial. Começa pelo WhatsApp Business, com catálogo e página de pedidos.
- Tudo no plano gratuito por enquanto (Vercel Hobby, Supabase Free).
- O sistema não deve presumir quem é o usuário (nada de "pai", "filho" ou "família").
- Termos financeiros: **Faturamento, Despesas, Lucro, Margem de lucro**.

## Identidade visual (em validação)

- **Direção escolhida:** inspirada no FETRAFI Nordeste, na versão "amarelo e laranja".
  - Cores: creme `#FFEED9`, marrom `#2A1601`, amarelo `#FFB31E`, laranja `#FF6614` e areia `#EBC58F`.
  - Verde do logo: `#0B864F`.
- **Fontes:** Londrina Solid (títulos em caixa alta, estilo letreiro) e Archivo (texto; versão larga, 125%, para rótulos).
- **Logo:** cacto verde com "DELÍCIAS DO SERTÃO" em letra condensada e "PRODUTOS REGIONAIS" em verde. Redesenhado em vetor a partir da fachada: `img/logo.svg` e `img/logo-claro.svg` no repositório `site`.
- **Elementos do sertão:** fachadas de casa do interior (platibanda, frontão), letra de abridor de letras e faixas de cor.
- **Direção adotada: amarelo e laranja.** O design system "Delícias do Sertão" no claude.ai (link abaixo) é a referência oficial: temas Creme (site) e Couro (gestão), componentes e DESIGN.md para o Stitch.
- Falta: fotos reais (produtos e o dono no balcão).

## O que está no ar

| O quê | Endereço | Onde |
|---|---|---|
| Landing page | https://deliciasdosertaorn.com.br | Vercel, projeto `delicias-site` (repositório `Delicias-do-Sertao/site`, HTML/CSS estático) |
| Sistema de gestão | https://gestao.deliciasdosertaorn.com.br | Vercel, projeto `delicias-gestao` (Next.js 16) |
| Código | github.com/Delicias-do-Sertao/gestao (sistema) e github.com/Delicias-do-Sertao/site (landing), ambos privados | branch `main` |
| Banco | Supabase, projeto `delicias-gestao` (id `yneblchzcfeaacftrihm`, São Paulo) | organização "Delicias do Sertão" |
| Domínio | deliciasdosertaorn.com.br | registrado em nome da família; DNS na Hostinger |

**DNS na Hostinger:**
- `A @` → `216.198.79.1` e `64.29.17.1`
- `CNAME www` → `3d69097cc39908e6.vercel-dns-017.com`
- `CNAME gestao` → `8a4f03df98d6761d.vercel-dns-017.com`

**Publicação:**
- O `delicias-site` está ligado ao GitHub: cada push na `main` publica sozinho.
- O `delicias-gestao` ainda não está ligado: publica por deploy manual. Para automatizar, use Vercel → Settings → Git → Connect.

## Sistema de gestão (gestao.)

- **Hoje (09/12/2026):** o sistema é **só o dashboard de faturamento mensal (jan a dez)**, em preto e branco (Archivo, logo monocromático), com login, "Sair" e a tela de nova senha (usada só pelo "Esqueci minha senha"). As telas de áreas, IA, memória, plano de ação e gestão de usuários foram **removidas do código** (estão no histórico do Git até o commit `21a71cb`). As tabelas continuam no banco. Usuários agora se gerenciam direto no Supabase.

- **Stack:** Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind v4, Supabase (Auth + Postgres com RLS) e AI SDK v7 via Vercel AI Gateway (modelo `google/gemini-3.1-flash-lite`, configurável pela variável `AI_MODEL`).
- **Quatro áreas:** Comercial, Operacional, Financeiro e Estratégico. Cada uma tem um especialista de IA com memória persistente em notas markdown no estilo Obsidian (`[[links]]`, versões e notas fixadas), além de plano de ação e indicadores.
- **Finanças:** dashboard de faturamento mensal com vendas e ticket médio (tabela `lancamentos` com coluna `vendas`, view `lancamentos_mensal`). Dados **reais do Gdoor** de 05/02/2025 a 26/10/2026 (`origem = 'importado'`, categoria `Vendas (Gdoor)`, um lançamento por dia), carregados pelo `scripts/gdoor/gerar-carga.sh` (o SQL gerado não vai para o git). Faturamento bruto = NFC-e (65) + pré-vendas (PV) finalizadas e não canceladas; NF-e 55 "também registrada em NFC-e" fica de fora.
- **Permissões:**
  - Papéis: admin, gestor e colaborador.
  - Acesso por área: nenhum, leitura ou edição.
  - Acesso a Finanças é separado.
  - Pré-cadastro por e-mail (`pre_cadastro`) e troca de senha obrigatória no primeiro acesso.
- **Usuários:**
  - Um admin (o dono) e uma pessoa só com leitura de Finanças. E-mails no Supabase (Authentication → Users), não aqui.
- **Migrations:** `supabase/migrations/0001` a `0004`. Seed: `seed.sql` (fora do git, o repositório é público) e `supabase/seed_financas_simulado.sql` (dados fictícios).

## Pendências

- [ ] Cadastrar cartão na Vercel (AI Gateway) para liberar o crédito grátis da IA (chat das áreas) e a geração de imagens.
- [ ] Supabase → Authentication: desligar cadastro público; Site URL `https://gestao.deliciasdosertaorn.com.br`; Redirect URLs com `https://gestao.deliciasdosertaorn.com.br/**`.
- [ ] Fotos reais para a landing page (produtos da Queijeira do Neto, balcão, fachada).
- [ ] Confirmar o número da loja (23 ou 25), o horário de funcionamento e as cidades de origem dos produtos.
- [x] Faturamento e vendas do Gdoor no dashboard (até 26/10/2026). Falta: custos/despesas e atualizar a partir de 27/10.

## Artefatos no claude.ai (abrem com a mesma conta)

- Protótipo do site com 4 versões de cor: https://claude.ai/artifact/U1VfWdDjZqjAb7aamuB4wL
- Design system oficial (amarelo e laranja): https://claude.ai/artifact/AY4kpKLpGE5AfRxF4aJBTD
- Página de pedidos no estilo Mangai (primeira versão): https://claude.ai/code/artifact/9fe40c06-d29a-4c65-978f-d8e0903f8b64
