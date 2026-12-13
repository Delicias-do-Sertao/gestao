# Delícias do Sertão · Gestão

Sistema interno de gestão da Delícias do Sertão (Neópolis, Natal/RN). Quatro especialistas de IA (Comercial, Operacional, Financeiro e Estratégico) que leem e escrevem numa memória permanente da empresa, um plano de ação único, indicadores por área e controle de acesso por pessoa e por área.

**Stack:** Next.js 16 (App Router, TypeScript) · Supabase (Postgres, Auth, RLS) · IA pelo Vercel AI Gateway (crédito gratuito mensal, sem chave) · Vercel · domínio deliciasdosertaorn.com.br.

---

## Como funciona

| Parte | O que faz |
|---|---|
| **Especialistas** (`/area/<area>`) | Chat com um consultor por área. Antes de responder, ele carrega as notas fixadas e o índice da memória e usa ferramentas para buscar e ler notas, salvar o que aprendeu, registrar ações e consultar KPIs. Cada resposta mostra o que ele leu e gravou. |
| **Memória** (`/memoria`) | Notas em Markdown organizadas em `empresa/`, `decisoes/` e uma pasta por área. Aceita `[[links]]` do Obsidian. Toda edição guarda a versão anterior (`note_versions`). Notas **fixadas** entram em toda conversa. |
| **Obsidian** | "Baixar para o Obsidian" gera um .zip que vira um cofre (vault). Edite lá, compacte e envie de volta em "Enviar notas editadas no Obsidian". As notas são substituídas pelo caminho e a versão anterior fica guardada. |
| **Plano de ação** (`/acoes`) | Cada ação segue o formato do consultor: diagnóstico, impacto, recomendação, justificativa, implementação, prioridade e indicador. A IA só cria ações como **proposta**; a gestão aprova. |
| **Indicadores** (`/area/<area>/indicadores`) | KPIs com meta e valor mensal. Os especialistas leem esses números. |
| **Usuários e acessos** (`/admin`) | Papéis e acesso por área (sem acesso, leitura ou edição). |

### Permissões

| Papel | O que pode |
|---|---|
| Administrador | Tudo, inclusive usuários e acessos. O **primeiro usuário criado vira administrador automaticamente.** |
| Gestor | As áreas liberadas para ele, mais editar as notas de `empresa/` e `decisoes/`. |
| Colaborador | Só as áreas liberadas, com leitura ou edição. Lê as notas da empresa, mas não as edita. |

As regras valem **no banco** (Row Level Security), não só na tela. O especialista age com as permissões de quem está conversando: se a pessoa só tem leitura, ele não consegue salvar notas nem criar ações.

### Estrutura

```
supabase/migrations/0001_init.sql   esquema, funções de permissão e RLS
(fora do git) seed.sql             memória inicial da empresa: fica só no computador do dono
src/lib/ai/                         prompts, ferramentas e laço do agente (AI SDK + AI Gateway)
src/lib/auth.ts                     sessão, papel e acesso por área
src/app/(app)/                      telas internas
src/app/api/chat                    conversa com os especialistas
src/app/api/vault                   exportar/importar o cofre do Obsidian
src/proxy.ts                        renova a sessão e manda para /login
```

---

## Colocar no ar: passo a passo

Leva cerca de 1 hora. Siga na ordem.

### 1. Repositório (GitHub)
1. Crie um repositório **privado**, por exemplo `delicias-gestao`.
2. Na pasta do projeto: `git init && git add . && git commit -m "Primeira versão" && git branch -M main && git remote add origin <url> && git push -u origin main`

### 2. Banco e autenticação (Supabase)
1. Em supabase.com, crie a organização e um projeto. Região: **South America (São Paulo)**. Guarde a senha do banco.
2. **SQL Editor** → cole e rode `supabase/migrations/0001_init.sql`.
3. **SQL Editor** → cole e rode o `seed.sql` da memória inicial (não fica no repositório, que é público: peça ao dono). Não duplica se rodar de novo.
4. **Authentication → Sign In / Providers → Email:** deixe o e-mail ativo e **desligue "Allow new users to sign up"**. Assim só o administrador cria contas.
5. **Authentication → Users → Add user → Create new user:** seu e-mail e uma senha forte, com **Auto Confirm User** marcado. Esse primeiro usuário vira administrador.
6. **Project Settings → API Keys:** copie a URL do projeto, a chave pública (publishable/anon) e a chave secreta (secret/service_role).

### 3. IA (Vercel AI Gateway)
Nada a configurar: na Vercel, o sistema se autentica no AI Gateway pelo token OIDC do próprio projeto. O plano gratuito dá um crédito mensal e cobre só uma parte dos modelos, com limite de uso por minuto. O modelo padrão é `google/gemini-3.1-flash-lite`. Para trocar, use a variável `AI_MODEL` (ex.: `anthropic/claude-sonnet-5.5`, que exige créditos pagos). Comprar créditos tira a conta da faixa gratuita.

### 4. Hospedagem (Vercel)
1. Em vercel.com, entre com o GitHub e importe o repositório. O framework é detectado como Next.js.
2. Em **Environment Variables**, cadastre `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (passo 2). `SUPABASE_SERVICE_ROLE_KEY` é opcional: só serve para criar acessos pela tela do sistema.
3. Faça o deploy e teste no endereço `*.vercel.app`.

### 5. Domínio (Registro.br)
1. Em registro.br, consulte se `deliciasdosertaorn.com.br` está livre e registre no **CNPJ da loja** (ou CPF do dono). Custa R$ 40 por ano.
2. Na Vercel: **Project → Settings → Domains → Add** → `gestao.deliciasdosertaorn.com.br`. A Vercel mostra o registro DNS a criar (um CNAME para `gestao`).
3. No Registro.br: **Domínio → DNS → Editar zona** e crie esse CNAME exatamente como a Vercel mostrou. Em minutos a Vercel emite o certificado HTTPS.
4. De volta ao Supabase: **Authentication → URL Configuration → Site URL** = `https://gestao.deliciasdosertaorn.com.br`.

O domínio principal (`deliciasdosertaorn.com.br`, sem `gestao.`) fica livre para a página de pedidos dos clientes.

### 6. Primeiro acesso
Entre com o usuário do passo 2.5. Em **Usuários e acessos**, adicione as outras pessoas e libere as áreas de cada uma.

---

## Custos mensais (referência de dez/2026)

| Item | Começo | Quando crescer |
|---|---|---|
| Supabase | **Free**: US$ 0. Pausa o projeto após 1 semana sem uso e não tem backup automático. | **Pro**: a partir de US$ 25/mês, sem pausa e com backup diário. Recomendado quando os dados financeiros reais entrarem. |
| Vercel | **Hobby**: gratuito. Os termos restringem o Hobby a uso pessoal/não comercial; avalie migrar. | **Pro**: US$ 20/mês por membro. |
| IA (Vercel AI Gateway) | Crédito gratuito mensal, só para os modelos da faixa gratuita. | Créditos pagos liberam modelos melhores (ex.: Claude). |
| Domínio .com.br | R$ 40/ano | — |

---

## Desenvolvimento local

```bash
cp .env.example .env.local   # preencha com um projeto Supabase de teste
npm install
npm run dev                  # http://localhost:3000
npm run build && npm run lint
```

Para mudar o banco, crie `supabase/migrations/0002_<descricao>.sql` e rode no SQL Editor. Não altere migrations já aplicadas.

### Ajustar os especialistas
- Persona e regras comuns: `src/lib/ai/prompts.ts` (`BASE`).
- Foco de cada área: `POR_AREA` no mesmo arquivo e `AREA_INFO` em `src/lib/areas.ts`.
- Ferramentas: `src/lib/ai/tools.ts`.
- Modelo: variável `AI_MODEL` (formato `provedor/modelo` do AI Gateway).

O jeito mais barato de "ensinar" o sistema é escrever ou fixar notas na Memória. Não precisa mexer em código.

---

## Próximos passos sugeridos
1. **Importar vendas do Gdoor:** exportar CSV de vendas por produto e criar uma tela de importação para o Financeiro. A tabela de destino ainda não existe.
2. **Respostas em tempo real (streaming)** no chat.
3. **Sincronização contínua com o Obsidian** via Git (por exemplo, o plugin Obsidian Git num repositório só de notas), no lugar do .zip.
4. **Relatório semanal automático** do especialista Estratégico, salvo em `estrategico/semanal/`.
