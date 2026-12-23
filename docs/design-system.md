# Design system do Vintage Camera

Decisão de 08/12/2026. A fonte única de verdade é `site/tokens.css`: nenhum outro arquivo escreve uma cor, um tamanho de texto ou uma margem que não venha de lá.

## Aparência

- **Home:** ondas de cor animadas (seção "Home" abaixo), texto branco. É a única tela com fundo em movimento.
- **Claras** (fundo `#FFFFFF`, texto `#1C1C1E`): Coleção, Revelar, Galeria, Foto, o painel Câmeras e o painel de ajustes.
- **A captura é escura** (`.theme-capture`, fundo `#000000`), porque é o visor em tempo real.
- A barra do navegador acompanha: `theme-color` é `#000000` só em `#camera`, `#FFFFFF` no resto.

## Home (referência: gasparian.co)

Comportamento medido em gasparian.co no dia 08/12/2026, lendo o estilo calculado do fundo:

- é um `repeating-radial-gradient` de três cores;
- o centro fica fixo em 53,5% da largura e 176,5% da altura, bem abaixo da tela;
- há uma cor a cada terço do raio, com o raio até o canto mais distante;
- as paradas avançam cerca de 6,4% do raio por segundo, ou seja, uma cor leva cerca de 5,2 s para ocupar o lugar da seguinte;
- não reage ao ponteiro;
- o nome fica no alto à esquerda e o relógio no alto à direita, os dois em branco; as pílulas ficam embaixo à esquerda.

Nossa versão é um shader WebGL próprio (`site/home.js`) com o mesmo centro, o mesmo espaçamento e a mesma velocidade. As cores são as System Colors da Apple (padrão claro), lidas dos tokens. Elas vêm em pares de uma cor fria e uma quente, com o systemGray6 como faixa clara entre os pares, como a faixa clara da referência:

Blue/Orange → Cyan/Pink → Indigo/Yellow → Teal/Red → Purple/Green → Mint/Brown

São 18 paradas: a paleta inteira passa em cerca de 94 s e continua sem reiniciar. A fase fica guardada na sessão. Com "reduzir movimento", aparece um quadro parado. Sem WebGL, fica um gradiente CSS com as mesmas cores.

Botões da Home:

- **Câmera:** Liquid Glass azul (`.btn.primary`).
- **Revelar, Galeria e Coleção:** Liquid Glass sem tonalização (`.btn.clear`), pela especificação "Button - Liquid Glass - Text".
  - Na Figma, as camadas do preenchimento se misturam com o que está atrás. No navegador isso não funciona: qualquer `mix-blend-mode` dentro do botão o isola, e o `backdrop-filter` deixa de ver as ondas.
  - Por isso resolvi a pilha por conta, por canal, sobre um fundo B. O resultado é ≈ 0,56·B + 107: o fundo a 95% de brilho sob um branco a 42%. A cor das ondas atravessa o botão, como no material.
  - O texto é `#1A1A1A`, com peso 400 (não 510).

Crédito: "Created by Gabriel Braga" no canto inferior direito (no celular, embaixo dos botões), com link para bragahouser.com.br.

## Captura

- **Barra de cima:** voltar · menu **Câmeras** (mostra discretamente a câmera escolhida) · flash e ajustes.
- **Seleção de câmera:** a lista não fica mais sobre o visor. O menu abre um painel claro com número, nome, ano, formato e filme de cada câmera, e um ✓ na escolhida. Escolher fecha o painel.
- **Ajustes:** luz da cena, timer, grade, exposição, filme, lente e quadro ficam no painel ⋯.

## Cores

Fonte: Apple Human Interface Guidelines › Color, dados JSON da página (registro de alterações "Updated system color values", 9 jun. 2025), lidos em 08/12/2026. A própria Apple avisa que os valores podem mudar entre versões do sistema.

Cada cor tem quatro variantes no `tokens.css`:

| Sufixo | Variante |
|---|---|
| `-l` | Default, claro |
| `-d` | Default, escuro |
| `-icl` | Contraste aumentado, claro |
| `-icd` | Contraste aumentado, escuro |

### System colors (RGB)

| Cor | Default claro | Default escuro | Contr. aum. claro | Contr. aum. escuro |
|---|---|---|---|---|
| Red | 255,56,60 `#FF383C` | 255,66,69 | 233,21,45 | 255,97,101 |
| Orange | 255,141,40 `#FF8D28` | 255,146,48 | 197,83,0 | 255,160,86 |
| Yellow | 255,204,0 `#FFCC00` | 255,214,0 | 161,106,0 | 254,223,67 |
| Green | 52,199,89 `#34C759` | 48,209,88 | 0,137,50 | 74,217,104 |
| Mint | 0,200,179 `#00C8B3` | 0,218,195 | 0,133,117 | 84,223,203 |
| Teal | 0,195,208 `#00C3D0` | 0,210,224 | 0,129,152 | 59,221,236 |
| Cyan | 0,192,232 `#00C0E8` | 60,211,254 | 0,126,174 | 109,217,255 |
| Blue | 0,136,255 `#0088FF` | 0,145,255 | 30,110,244 | 92,184,255 |
| Indigo | 97,85,245 `#6155F5` | 109,124,255 | 86,74,222 | 167,170,255 |
| Purple | 203,48,224 `#CB30E0` | 219,52,242 | 176,47,194 | 234,141,255 |
| Pink | 255,45,85 `#FF2D55` | 255,55,95 | 231,18,77 | 255,138,196 |
| Brown | 172,127,94 `#AC7F5E` | 183,138,102 | 149,109,81 | 219,166,121 |

### System grays, iOS/iPadOS (RGB)

| Token | Default claro | Default escuro | Contr. aum. claro | Contr. aum. escuro |
|---|---|---|---|---|
| systemGray | 142,142,147 `#8E8E93` | 142,142,147 | 108,108,112 | 174,174,178 |
| systemGray2 | 174,174,178 `#AEAEB2` | 99,99,102 | 142,142,147 | 124,124,128 |
| systemGray3 | 199,199,204 `#C7C7CC` | 72,72,74 | 174,174,178 | 84,84,86 |
| systemGray4 | 209,209,214 `#D1D1D6` | 58,58,60 | 188,188,192 | 68,68,70 |
| systemGray5 | 229,229,234 `#E5E5EA` | 44,44,46 | 216,216,220 | 54,54,56 |
| systemGray6 | 242,242,247 `#F2F2F7` | 28,28,30 | 235,235,240 | 36,36,38 |

Na página da Apple, as colunas da tabela de cinzas são imagens. A variante de cada valor foi lida do nome do arquivo de cada imagem (`ios-default-…`, `ios-accessible-…`). Os valores Default claro conferem com a especificação do briefing.

### Papéis

| Token semântico | Claro | Captura (escuro) | Uso |
|---|---|---|---|
| `--accent` | Blue `#0088FF` | Blue escuro `#0091FF` | ação, seleção, foco, links |
| `--accent-wash` | azul a 10% | azul a 18% | linha ou cartão selecionado |
| `--surface` | `#FFFFFF` | `#000000` | fundo |
| `--surface-2` | systemGray6 | systemGray6 escuro | cartões, campos, painéis |
| `--separator` | systemGray4 | systemGray4 escuro | divisórias |
| `--text` / `--text-2` | `#1C1C1E` / systemGray | branco / rótulo secundário escuro | texto |
| `--destructive` | Red | Red escuro | apagar |

O amarelo deixou de ser cor de produto. Com **Aumentar contraste** do sistema (`prefers-contrast: more`), os papéis passam para as variantes de contraste aumentado.

### Contraste medido (WCAG 2)

| Par | Razão |
|---|---|
| `#1C1C1E` sobre branco | 17,0:1 |
| `#0088FF` sobre branco, e branco sobre `#0088FF` | 3,52:1 |
| systemGray `#8E8E93` sobre branco | 3,26:1 |
| Contraste aumentado: `#1E6EF4` sobre branco | 4,57:1 |
| Contraste aumentado: `#6C6C70` sobre branco | 5,23:1 |
| `#0091FF` sobre preto (captura) | 6,49:1 |

O azul e o cinza padrão da Apple passam no critério de 3:1 para componentes e texto grande. Não passam no de 4,5:1 para texto de 17px Regular. Com contraste aumentado, os dois passam. Veja "Pendências".

## Tipo

- **Família:** a fonte do sistema: `-apple-system` (SF Pro) em aparelhos Apple, Segoe UI Variable no Windows, Roboto no Android. A interface não publica nenhum arquivo de fonte. As fontes dos pôsteres são outra coisa: ver [`poster-studio.md`](poster-studio.md).
- **Peso:** Regular (400) em todos os controles, rótulos, menus e navegação. O peso 600 fica só nos títulos de tela.
- **Por que mudou:** a fonte anterior (PP Pangram Sans) só tinha os arquivos Light, Medium e Semibold. O `@font-face` mandava o peso 400 para o arquivo Medium, então todo texto "normal" saía Medium.
- **Tamanhos:**
  - botão: 17/18px;
  - corpo: 17/22px;
  - nota: 13/18px;
  - legenda: 12px.
- **Espaçamento entre letras:** −0,41px, o valor da SF Pro a 17px.
- `font-synthesis: none`, para o navegador não fabricar negrito.

## Grid

| | Mobile (< 600px) | Tablet (600–1023px) | Desktop (≥ 1024px) |
|---|---|---|---|
| Colunas | 4 | 8 | 12 |
| Margem externa | 24px | 32px | 40px |
| Gutter | 16px | 20px | 24px |
| Largura máxima | 1440px, centralizada | | |

- `.page` é o contêiner: largura máxima, margens e áreas seguras.
- `.grid` cria as colunas.
- Cada tela posiciona seus elementos por colunas:

| Tela | Mobile (de 4) | Tablet (de 8) | Desktop (de 12) |
|---|---|---|---|
| Home: título e relógio | 2 + 2 | 4 + 4 | 6 + 6 |
| Home: botões | 2 cada | 2 cada | 2 cada, a partir da coluna 3 |
| Coleção: cartões | 4 | 4 | 3 |
| Galeria: miniaturas | 2 | 2 | 2 |
| Revelar: imagem + painel | 4, empilhados | 8, empilhados | 8 + 4 |

A captura segue as mesmas margens e as áreas seguras. O visor ocupa o que sobra, como numa câmera.

Espaçamento em base 4: 4, 8, 12, 16, 20, 24, 32, 40 e 48px.

## Botão (Liquid Glass)

O botão é um componente só: `.btn` (secundário) e `.btn.primary` (proeminente). `site/glass.js` monta as camadas em todo `.btn` e em todo `.lg-host` (grupos de controles da captura).

| Camada | Elemento | O que faz |
|---|---|---|
| BG | `.lg__bg` | `backdrop-filter`: refração (no Chromium), desfoque de 0,6 a 1,5px e saturação 1,6 |
| Fill + Shadow | `.lg__fill` | branco a 50%, sombra 0 8 24 a 8% |
| White Backing | `.lg__backing` | `#FFFFFF` a 0,94, 0,5px maior que o contorno; só no proeminente |
| Tint | `.lg__tint` | `#0088FF` em `plus-darker` (WebKit); `multiply` nos outros, que dá a mesma cor sobre o branco opaco |
| Glass Effect | `.lg__glass` | borda iluminada no alto à esquerda, borda mais fraca embaixo à direita, filete de 0,5px e um reflexo radial que segue o ponteiro |
| Text | `.lg__content` | grade de 3 colunas; com ícone, a coluna da direita tem a mesma largura do ícone, e o texto fica no centro geométrico |

**Medidas:**
- altura 50px (44px no compacto);
- raio 1000px;
- padding 16px 20px;
- gap 4px;
- `isolation: isolate`.

**Refração:**
- Um canvas desenha um mapa de deslocamento para cada tamanho de botão.
- Ele usa a distância com sinal até o retângulo arredondado. Dentro de uma faixa junto à borda (42% da altura), cada pixel recebe um vetor normal à borda, com força t², que cresce até o aro. O meio fica sem deslocamento, portanto nítido.
- O mapa é codificado em R/G em torno de 128 e aplicado por `feDisplacementMap` (escala de 30% da altura) via `backdrop-filter: url(#…)`.
- O vetor aponta **para fora**: a borda mostra o que está logo além dela, dobrado para dentro, como a borda de uma lente convexa. Testei também apontando para dentro: as pontas da cápsula viravam manchas lisas.

**Compatibilidade:**
- **Chromium (Chrome, Edge):** desenha a refração. Verifiquei com listras atrás dos botões.
- **Safari:** não desenha SVG em `backdrop-filter` (WebKit bug 245510).
- **Firefox:** falha em silêncio com `feImage` e `feDisplacementMap` (Mozilla bug 1972363).
- `@supports` não detecta isso, porque `url()` é sintaxe válida em todo lugar. Por isso a refração só liga quando `navigator.userAgentData` informa Chromium.
- Os outros motores ficam com as camadas CSS, que foram desenhadas para parecer acabadas sem ela.
- Para ver esse visual no Chrome, use `?glass=fallback`.

**Estados:**

| Estado | Efeito |
|---|---|
| Hover | reflexo e preenchimento mais fortes |
| Movimento do ponteiro | o reflexo segue o cursor |
| Pressionado | escala 0,96 e tinta 8% mais escura |
| Foco | contorno azul de 2px |
| Desativado | opacidade 0,4 |

**Preferências do sistema:**
- **Reduzir transparência:** sem `backdrop-filter`; o preenchimento fica opaco (systemGray6).
- **Aumentar contraste:** preenchimento sólido com borda.
- **Reduzir movimento:** sem reflexo seguindo o ponteiro e sem animações.

**Onde o vidro aparece:**
- botões da Home, cabeçalhos das folhas, ações do Revelar e da foto;
- na captura: voltar, formato, barra rápida, miniatura, modos e virar câmera.

Cartões, listas e campos não usam vidro.

## Pendências

- Na Home branca não há nada atrás dos botões para refratar: ali o vidro aparece pelas bordas e pelo reflexo. Ele mostra a refração sobre conteúdo: a galeria rolando sob o cabeçalho e o visor da captura.
- O azul `#0088FF` sobre branco (3,52:1) não chega a 4,5:1 para texto de 17px Regular. A especificação pede esse azul; com Aumentar contraste do sistema ele vira `#1E6EF4` (4,57:1).
- Safari e Firefox não foram testados nesta máquina: não há Safari nem Firefox instalados. O código para esses motores é só o caminho sem refração.
