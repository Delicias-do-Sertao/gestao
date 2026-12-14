---
name: atualizar-faturamento-gdoor
description: Atualiza o faturamento e as vendas do painel de gestão a partir de um backup novo do banco Gdoor (Firebird) da loja. Use quando o usuário trouxer um backup novo, disser "atualiza os dados", "carrega o faturamento", "subi um backup da loja" ou perguntar como atualizar o painel.
---

# Atualizar o faturamento a partir de um backup do Gdoor

O painel lê do Supabase: `/financas` e `/custos` da tabela `public.lancamentos` (faturamento e custo das mercadorias por dia; as despesas manuais nunca são tocadas pela carga); `/horarios`, `/produtos` e `/saude` das tabelas `gdoor_*` (migration 0005), que a mesma carga recarrega inteiras. Os dados vêm do banco Firebird do Gdoor, copiado da loja. A regra do faturamento bruto está no `CLAUDE.md`; não mude sem falar com o dono.

## 1. Achar e extrair o backup

- O backup costuma vir como `.rar` em `C:\Users\Pedro\Downloads` (ex.: `2026-10-27 RR.rar`). Pergunte qual é, se houver mais de um.
- Extraia **numa pasta nova e vazia** e confira que veio o `DATAGES.FDB` (o banco principal, ~900 MB). Ex.: `7z x "<arquivo>.rar" -o"C:\Users\Pedro\firebird-loja\novo"`.
- Pare o container antes de trocar o arquivo: `docker stop fb-loja`. Mova o `DATAGES.FDB` novo para `C:\Users\Pedro\firebird-loja\db\` (substitui o antigo).

## 2. Subir o Firebird

- O Docker Desktop precisa estar aberto (se `docker ps` falhar, peça para o usuário abrir ou inicie-o e espere).
- `docker start fb-loja`. Se o container não existir, crie (pergunte antes):
  `docker run -d --name fb-loja -p 3050:3050 -e FIREBIRD_ROOT_PASSWORD=masterkey -v "C:\Users\Pedro\firebird-loja\db:/var/lib/firebird/data" firebirdsql/firebird:5`
- No Git Bash, use `export MSYS_NO_PATHCONV=1` antes de `docker exec`, senão o caminho `/opt/firebird/bin/isql` é estragado.

## 3. Descobrir de onde recarregar

- Pergunte ao usuário, ou rode no SQL Editor do Supabase: `select max(data) from public.lancamentos where categoria = 'Vendas (Gdoor)';`
- Use o **primeiro dia do mês** dessa data como DATA_INICIAL (o último mês costuma estar incompleto e precisa ser refeito).
- Confira no Firebird até onde vai o backup novo: `SELECT MAX(DATA_EMISSAO) FROM VENDAS;`

## 4. Gerar e conferir a carga

Da raiz do repositório:

```bash
bash scripts/gdoor/gerar-carga.sh AAAA-MM-01 > "<scratchpad>/carga.sql"
```

O script imprime no stderr quantos dias e o intervalo, quantos dias de custo das mercadorias, e quantas linhas de horário, produtos, alertas e contas a pagar. Se alguma consulta voltar vazia (ex.: o Docker reiniciou no meio), o script para com ERRO em vez de gerar uma carga que apagaria tabelas: rode de novo. Se aparecer "Malformed string", o texto não está sendo lido como WIN1252: confira a função `fb` do script. Antes de carregar:
- Some por mês (vendas e faturamento) e mostre ao usuário numa tabela.
- Desconfie de mês com queda ou alta muito fora do padrão e de dia com valor zero: confira no Firebird antes.
- **Não commite** o `carga.sql`.

## 5. Carregar no Supabase

- **Preferido: conector do Supabase (MCP `execute_sql` / `apply_migration`, projeto `yneblchzcfeaacftrihm`).** O dono autorizou rodar sem pedir confirmação. O arquivo inteiro é grande demais para mandar de uma vez: extraia só as linhas que mudam em formato compacto (`(data,valor,vendas)`) e rode `begin; delete …; insert … select from (values …); commit;` por tabela. Confira contagem e soma contra o stderr do script.
- Sem o conector, use o SQL Editor pelo navegador, como abaixo.

- O SQL Editor fica em https://supabase.com/dashboard/project/yneblchzcfeaacftrihm/sql/new. O usuário precisa estar logado (não digite senha por ele).
- Mostre o resumo e peça confirmação antes de rodar: a carga apaga e recarrega os dias a partir da DATA_INICIAL.
- Cole o `carga.sql` e rode. O Supabase pede confirmação por ser uma consulta destrutiva.
- A consulta do fim lista quantas linhas cada tabela recebeu: compare com o stderr do passo 4.
- O arquivo passa de 500 KB. Não dá para digitar nem buscar com `fetch` de um servidor local (o CSP do Supabase bloqueia). Funciona pela área de transferência: `Get-Content -Raw -Encoding UTF8 carga.sql | Set-Clipboard` no PowerShell, clique no editor, Ctrl+A, Ctrl+V, Ctrl+Enter e confirme "Run query". Depois apague o editor (a carga fica salva na consulta se não apagar).

## 6. Conferir no painel

- Abra https://gestao.deliciasdosertaorn.com.br/financas (o usuário precisa estar logado), e depois `/horarios`, `/produtos` e `/saude`.
- O topo deve dizer "Dados até <último dia do backup>". O último mês aparece como "incompleto" se o backup não chegou ao fim do mês.
- Não precisa publicar código: o painel lê direto do banco.
