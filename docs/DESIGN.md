---
version: alpha
name: Delícias do Sertão
description: Loja de produtos regionais do sertão do RN, desde 2005. Popular, nordestino e moderno — placa pintada à mão, cor chapada amarela e laranja, fachadas de casas do interior. Mobile-first, muito legível para público mais velho.
colors:
  primary: "#B8400A"
  on-primary: "#FFEED9"
  primary-hover: "#963307"
  secondary: "#D9A03F"
  on-secondary: "#2A1601"
  tertiary: "#EBC58F"
  on-tertiary: "#2A1601"
  background: "#FFEED9"
  on-background: "#2A1601"
  surface: "#FFF7EC"
  surface-variant: "#F7DDBE"
  on-surface: "#2A1601"
  on-surface-variant: "#6B4A2E"
  muted: "#7A5A3A"
  outline: "#8E6A48"
  outline-variant: "#E8C9A0"
  inverse-surface: "#2A1601"
  inverse-on-surface: "#FFEED9"
  success: "#0B864F"
  on-success: "#FFFFFF"
  error: "#C62828"
  on-error: "#FFFFFF"
  dark:
    background: "#1A0E02"
    surface: "#2A1601"
    surface-variant: "#3A2210"
    on-surface: "#FFEED9"
    on-surface-variant: "#F2D3AE"
    muted: "#D9B98F"
    outline: "#A07E5C"
    success: "#3DBE7F"
    error: "#FF7A6B"
typography:
  display:
    fontFamily: Londrina Solid
    fontSize: 88px
    fontWeight: 900
    lineHeight: 81px
  headline-lg:
    fontFamily: Londrina Solid
    fontSize: 72px
    fontWeight: 900
    lineHeight: 66px
  headline-md:
    fontFamily: Londrina Solid
    fontSize: 52px
    fontWeight: 900
    lineHeight: 48px
  headline-mobile:
    fontFamily: Londrina Solid
    fontSize: 44px
    fontWeight: 900
    lineHeight: 41px
  label-wide:
    fontFamily: Archivo
    fontSize: 15px
    fontWeight: 800
    lineHeight: 20px
    letterSpacing: 0.04em
  overline:
    fontFamily: Archivo
    fontSize: 13px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.28em
  body-lg:
    fontFamily: Archivo
    fontSize: 20px
    fontWeight: 400
    lineHeight: 30px
  body-md:
    fontFamily: Archivo
    fontSize: 18px
    fontWeight: 400
    lineHeight: 27px
  body-sm:
    fontFamily: Archivo
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  product-name:
    fontFamily: Archivo
    fontSize: 19px
    fontWeight: 800
    lineHeight: 23px
  price:
    fontFamily: Archivo
    fontSize: 20px
    fontWeight: 800
    lineHeight: 24px
    fontFeature: '"tnum" 1'
  caption:
    fontFamily: Archivo
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
rounded:
  none: 0px
  field: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  gutter: 20px
  lg: 24px
  xl: 32px
  section-mobile: 56px
  section-desktop: 72px
  max-width: 1240px
motion:
  lift:
    duration: 150ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-wide}"
    rounded: "{rounded.none}"
    height: 52px
    padding: 22px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-dark:
    backgroundColor: "{colors.inverse-surface}"
    textColor: "{colors.inverse-on-surface}"
    typography: "{typography.label-wide}"
    rounded: "{rounded.none}"
    height: 52px
  title-band-1:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.display}"
    rounded: "{rounded.none}"
  title-band-2:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display}"
    rounded: "{rounded.none}"
  category-block-yellow:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.none}"
    padding: 24px
  category-block-orange:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.none}"
    padding: 24px
  dark-section:
    backgroundColor: "{colors.inverse-surface}"
    textColor: "{colors.inverse-on-surface}"
  yellow-section:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
  product-photo-empty:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.muted}"
    rounded: "{rounded.none}"
  product-name:
    textColor: "{colors.on-surface}"
    typography: "{typography.product-name}"
  product-origin:
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.overline}"
  product-price:
    textColor: "{colors.on-surface}"
    typography: "{typography.price}"
  facade-third:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.field}"
    height: 52px
    typography: "{typography.body-md}"
  input-border:
    backgroundColor: "{colors.outline}"
    height: 2px
  divider:
    backgroundColor: "{colors.outline-variant}"
    height: 1px
  quantity-stepper:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    height: 50px
  floating-order-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-wide}"
    rounded: "{rounded.none}"
    height: 56px
  success-badge:
    backgroundColor: "{colors.success}"
    textColor: "{colors.on-success}"
  error-banner:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
  dashboard-page:
    backgroundColor: "{colors.dark.background}"
    textColor: "{colors.dark.on-surface}"
  dashboard-card:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface-variant}"
  dashboard-fill:
    backgroundColor: "{colors.dark.surface-variant}"
    textColor: "{colors.dark.muted}"
  dashboard-border:
    backgroundColor: "{colors.dark.outline}"
    height: 1px
  dashboard-profit:
    textColor: "{colors.dark.success}"
  dashboard-loss:
    textColor: "{colors.dark.error}"
---

# Design System: Delícias do Sertão

## Overview

Delícias do Sertão é uma loja de produtos regionais do sertão do RN, com balcão em Neópolis, Natal/RN, desde 2005. Vende queijo de coalho (o mais vendido vem da Queijeira do Neto), manteiga da terra, nata, carne de sol, carneiro, linguiça, feijão da terra, bolacha copinha, rapadura, doces e kits de presente. Os pedidos chegam pelo WhatsApp e são entregues de motoboy.

**Sensação:** Nordeste popular com layout moderno. É a placa pintada à mão do comércio do interior, a rua de casinhas coloridas e a feira, organizadas com cor chapada, grade limpa e muito respiro. A referência direta é a identidade da Conferência FETRAFI Nordeste: título em faixas de cor chapada, letra de letreiro em caixa alta e texto largo espaçado. **Não é** São João caricato: sem bandeirinhas, cangaceiro, cacto com rosto, emoji ou textura de papel.

**Público:** pessoas de 45 a 75 anos. **Mobile-first**, com letra grande, contraste alto, alvos de toque de 52px ou mais e um caminho só até o WhatsApp.

**Idioma:** português do Brasil. Preço sempre como "R$ 59,90/kg".

## Colors

- **Laranja (#B8400A) — primary:** ação principal ("Fazer pedido", "Ver os produtos") e segunda faixa de título. Texto sobre laranja é creme.
- **Amarelo (#D9A03F) — secondary:** a cor-mãe da marca. Primeira faixa de título, blocos de categoria e seções inteiras.
- **Areia (#EBC58F) — tertiary:** terceira cor das fachadas.
- **Creme (#FFEED9) — background:** fundo da página. Nunca branco puro.
- **Couro (#2A1601) — on-surface / inverse-surface:** todo o texto, os contornos de 3px e as seções escuras (catálogo, rodapé). Nunca preto puro.
- **Verde (#0B864F) — success:** só no cacto do logo e para sucesso ou lucro.
- **Regras:**
  - Laranja (o mesmo do logo) pode ser texto sobre creme; texto sobre laranja é creme.
  - As seções alternam fundos inteiros: creme, couro, creme, amarelo, creme, couro.
  - Nada de azul, roxo, rosa ou vermelho vivo.
  - O tema escuro (`colors.dark`) é só para o painel interno de gestão.

## Typography

- **Londrina Solid Black (900):** títulos, sempre em CAIXA ALTA, com até 5 palavras. Desenho à mão, com jeito de letreiro de abridor de letras.
- **Archivo:** todo o resto.
  - **Versão larga (`font-stretch: 125%`, caixa alta):** botões (800, +0,04em) e sobrelinhas (500, +0,28em), como "NEÓPOLIS · NATAL | DESDE 2005".
  - **Versão normal:** corpo do texto, a partir de 18px.
- Preço em couro, peso 800, números tabulares.

## Layout

- **Mobile-first em 390px:** margem de 20px, seções com 56px de respiro e títulos de 44–48px.
  - Botão fixo "Fazer pedido" em laranja no rodapé da tela.
  - Menu de seções numa linha que rola na horizontal, abaixo do logo.
- **Computador:** largura máxima de 1240px, seções com 72px de respiro, abertura em duas colunas (texto e rua de fachadas), catálogo em 4 colunas e categorias em 4 blocos.
- **Página inicial:**
  1. Cabeçalho creme com logo e botão escuro "Pedir no WhatsApp".
  2. **Abertura:** sobrelinha, título em duas faixas ("DO SERTÃO" no amarelo, "PRO SEU BALCÃO" no laranja), sobrelinha de lugar e data, frase, botão laranja e uma rua de 6 fachadas.
  3. **"O que tem no balcão":** seção couro com 4 blocos de categoria, alternando amarelo e laranja.
  4. **"Mais pedidos":** 4 cartões de produto.
  5. **"De onde vem":** seção amarela com 3 fachadas legendadas pela origem.
  6. **"Como pedir":** 3 caixas de contorno com números grandes em laranja e o botão de WhatsApp.
  7. **"No mesmo balcão":** a loja desde 2005.
  8. Rodapé couro com logo claro, endereço e contato.

## Elevation & Depth

Totalmente chapado. Sem sombra, degradê, brilho ou vidro. A profundidade vem dos blocos de cor e da alternância creme/couro. A única sombra (0 8px 24px rgba(42,22,1,0.25)) fica no botão flutuante do celular.

## Shapes

- **Tudo reto:** cantos de 0px em botões, blocos, faixas, cartões e fotos. Exceções: campos (4px) e seletor de quantidade (pílula).
- **Contornos grossos:** 3px em couro, nas caixas sem cor de fundo.
- **Fachadas de casa do interior** (platibanda escalonada, frontão, curva, oitão): formas chapadas em amarelo, laranja e areia, com janelas e portas em couro, em grupos de 3 a 6, lado a lado e sem espaço entre elas. É o grafismo da marca.
- **Ícones:** traço de 2px (estilo Lucide), na cor do texto. Sem emoji.

## Motion & Micro-interaction

Botões e blocos sobem 2–3px ao passar o mouse (150ms, ease-out). Rolagem suave até as seções. Nada pisca nem pula.

## Voice & Content Strategy

Direta, próxima, como o atendente do balcão: "Você escolhe, a gente pesa, separa e manda de motoboy." Botões com verbo: "Fazer pedido", "Ver os produtos", "Ver no mapa". Nome do produto e, embaixo, a origem: "Queijo de coalho / QUEIJEIRA DO NETO". Sem "oxente", sem exclamação em série, sem superlativos.

## Components

- **button-primary:** laranja, texto creme, Archivo larga em caixa alta, reto, 52px (60px no fim do fluxo).
- **button-dark:** couro, texto creme. Fica no cabeçalho.
- **title-band-1 e title-band-2:** linhas do título da abertura, cada uma numa faixa de cor (amarela, depois laranja), com a segunda levemente recuada.
- **category-block:** bloco de cor inteiro, com o nome em Londrina no alto e a descrição embaixo. O bloco todo é o link.
- **product-card:** foto quadrada reta (sem foto: quadrado amarelo, laranja ou surface-variant), nome em 19px 800, origem em sobrelinha larga e preço em couro.
- **quantity-stepper:** pílula com contorno de 3px em couro, "−" vazado e "+" laranja.
- **step-box:** contorno de 3px em couro, número de 64px em Londrina laranja, título em Archivo larga e uma frase.
- **floating-order-button:** "FAZER PEDIDO", fixo embaixo no celular.

## Do's and Don'ts

**Faça**
- Use amarelo e laranja chapados como protagonistas, sobre creme e couro.
- Escreva títulos curtos em Londrina caixa alta, dentro de faixas de cor.
- Use as fachadas de casa do interior como ilustração.
- Mantenha letra grande, contraste alto e um caminho até o WhatsApp.

**Não faça**
- Arco-íris de cores (azul, roxo, rosa, verde-limão), degradê, sombra ou canto arredondado.
- Texto branco sobre amarelo, ou texto couro sobre laranja.
- Bandeirinha de São João, chapéu de cangaceiro, cacto com rosto, emoji ou clip-art.
- Foto de banco de imagem ou xilogravura falsa.
- Texto do site abaixo de 16px.
