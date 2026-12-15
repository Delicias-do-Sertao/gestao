-- Vendas por mês e forma de pagamento, vindas do caixa do Gdoor (MOV_OPERADORES; NFC-e de pré-venda
-- usa o movimento da pré-venda). Dinheiro já vem sem o troco. Recarregada inteira a cada carga.
create table public.gdoor_pagamentos_mes (
  ano int not null,
  mes int not null check (mes between 1 and 12),
  forma text not null check (forma in ('credito', 'debito', 'pix', 'dinheiro', 'fiado', 'outras')),
  vendas int not null,
  valor numeric(14, 2) not null,
  primary key (ano, mes, forma)
);

alter table public.gdoor_pagamentos_mes enable row level security;
create policy gdoor_pagamentos_mes_select on public.gdoor_pagamentos_mes for select using (public.nivel_financas() in ('leitura', 'edicao'));
