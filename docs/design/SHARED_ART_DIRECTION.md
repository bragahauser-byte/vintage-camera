# Direção de arte compartilhada: Vintage Camera e Album Poster

> Este documento é igual nos dois repositórios (`vintage-camera` e `album-poster`). A direção específica de cada produto fica no próprio repositório.
> Estado em 07/12/2026.

Os dois produtos são independentes, com código, interação e identidade próprios. Eles compartilham um **padrão de qualidade**:
- tipografia editorial;
- atmosfera escura sofisticada;
- grid de estúdio;
- componentes táteis;
- interface funcional tratada como parte da direção de arte, e não como uma aplicação genérica posta dentro de uma página bonita.

## Referências e o que se usa de cada uma

As referências foram observadas nos sites em 07/12/2026. Nenhuma fonte, logotipo, imagem ou layout delas é copiado.

### Tipografia: Type of Feeling (typeoffeeling.com)

**Observado**
- Display serifado de altíssimo contraste, com terminais expressivos, sobre preto.
- Texto corrido numa grotesca discreta, por volta de 18 px.
- A escala é a hierarquia: o título é enorme, e os metadados são pequenos e calmos.

**Princípio**
- Um título expressivo e serifado contra um texto humanista legível.
- Metadados em mono, pequenos e em caixa alta.
- Escala consciente: dois ou três tamanhos fortes, não uma rampa de dashboard.

**Fontes licenciadas** (SIL OFL 1.1, as fontes da foundry são comerciais e não são usadas)

| Produto | Display | Texto e interface | Por quê |
|---|---|---|---|
| Vintage Camera | **Alegreya** | **Alegreya Sans** | Serifa caligráfica e encorpada, com voz de catálogo de época, para objetos históricos. É a família sans irmã, quente e legível nos controles. |
| Album Poster | **Cormorant Garamond** (leve) | **Source Sans 3** | Contraste alto e fino, mais perto da delicadeza da tinta flutuante. Grotesca humanista neutra para os controles. |

Os dois usam uma mono do sistema para os metadados (ISO, obturador, semente, medidas).

### Atmosfera e superfícies: Belinatti (belinatti.com)

Valores lidos nos tokens `:root` da página e conferidos por amostragem de pixels da captura:

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#151718` | fundo das páginas editoriais, da galeria e do editor |
| `--grid-line` | `#2c2e2f` | linhas e divisões |
| `--glass-fill` | `rgba(34, 37, 37, .85)` | painéis, barra de navegação |
| `--glass-border` | `rgba(255, 255, 255, .06)` | borda interna dos painéis |
| `--media-bg` | `#222525` | fundo de mídia (palco do pôster, imagens) |
| `--tooltip-bg` | `#101111` | campos, trilhos |
| `--chip-text` | `#c6c6c6` | texto secundário |
| `--hover-ease` | `cubic-bezier(.22, 1, .36, 1)` | todas as transições |
| raios | 16 / 20 / 40 px | cartões / campos / pílulas |

**Onde a atmosfera não entra**
- **O visor da câmera** continua preto (`#000`), com cápsulas carvão e um amarelo para o que está ativo, como nas referências de interface de câmera (`vintage-camera/references/camera-ui/`). Fotografar pede escuro absoluto.
- **O pôster** tem liberdade cromática total. Em volta dele, a atmosfera ganha só um brilho muito fraco com as duas primeiras cores da paleta.

### Grid e composição: Porto Rocha (portorocha.com, Tom of Finland, United Flags of Fashion, uff.cfda.com)

**Observado** (página do projeto Tom of Finland)
- Painel fixo de cartões à esquerda, com cerca de 387 px, margens e calhas de 8 px e cartões de raio 10.
- Mídia grande à direita, com raio de 8.
- Título e descrição em dois tons.
- No UFF: imagem de tela cheia, com tipografia pequena e espaçada sobre ela.

**Princípio**
- Grid de 12 colunas com margem externa fluida (16 a 36 px) e calha de 8 a 16 px.
- Composição assimétrica: o título ocupa 4 colunas e o conteúdo 8.
- Objeto grande e texto pequeno; espaço vazio generoso entre as faixas.

**No produto**
- **Album Poster:** painel à esquerda e pôster à direita.
- **Vintage Camera no desktop:** a lista de câmeras à esquerda, o visor no centro e os controles à direita.

### Experiência editorial: Kunsthalle Basel (kunsthallebasel.ch/en/visit)

**Observado**
- Títulos serifados muito grandes, com a segunda linha em cinza: a hierarquia vem do tom, não do peso.
- Informação prática em blocos curtos, separados por linhas finas.

**Princípio**
- Títulos em duas linhas e dois tons nas duas páginas de entrada.
- Seções em faixas separadas por uma linha `#2c2e2f`.
- Listas de etapas com índice em mono.

## Componentes compartilhados

- **Pílulas:**
  - raio 40;
  - gradiente sutil de cima para baixo, luz interna de 1 px e sombra curta;
  - pressionadas, descem 1 px e encolhem 1,5%.
- **Ação principal:** sempre a cor do objeto do produto.
  - **Vintage Camera:** o amarelo da câmera.
  - **Album Poster:** a cor do papel.
- **Navegação editorial:** uma barra de vidro flutuante, com o nome à esquerda, as seções e a ação principal à direita.
- **Movimento:**
  - curva `cubic-bezier(.22, 1, .36, 1)`, entre 0,2 e 0,45 s;
  - `prefers-reduced-motion` desliga as transições.
- **Ícones:** traço de 1,7 px, sem preenchimento, 24 px.

## Onde os produtos divergem de propósito

| | Vintage Camera | Album Poster |
|---|---|---|
| Objeto | fotografia; visor preto | pôster impresso; papel claro |
| Controles | botões circulares e cápsulas de câmera, disparador, painéis de discos (referências de câmera) | botões volumosos, acolhedores e táteis; sliders com polegar cor de papel |
| Celular | captura em tela cheia | pôster em destaque e controles numa folha inferior |
| Idioma | português | inglês (protótipo) |

## Referências visuais: o que está e o que falta

- **Vintage Camera:**
  - `references/camera-ui/`: as cinco capturas da interface de câmera (visor de foto, alvo de foco, visor de vídeo, painel de vídeo, painel de foto);
  - `references/design/README.md`: os links e as observações das referências web.
- **Album Poster:**
  - `references/design/README.md`: os links e as observações das referências web;
  - `references/generative-art/README.md`: o que falta (ver abaixo).

Capturas de tela dos sites de terceiros **não** foram colocadas nos repositórios, que são públicos, porque são obras protegidas. As observações e os valores medidos estão descritos aqui.

**Arquivos citados nos briefs que não estão em nenhum dos repositórios nem no disco local** (é preciso disponibilizá-los):
1. `references/04-desired-fluid-poster-color-language.webp`: a imagem principal da linguagem de cor dos pôsteres.
2. As três imagens dos diagramas do GenCup mencionadas como anexo. Elas não chegaram às sessões de trabalho, e os nomes dos arquivos não são conhecidos.
3. As imagens de pôsteres fluidos mencionadas como anexo. Também não chegaram às sessões.
