# Poster Studio

Editor de pôsteres dentro do Vintage Camera: de uma a sete fotos, uma grade modular suíça, tipografia e exportação para o Instagram. Fica em `#poster` (início e projetos salvos) e `#poster/<id>` (editor). Entradas: a Home, a Galeria, a tela de uma foto e o resultado de Revelar.

O caminho é sempre o mesmo: escolher as fotos → escolher a composição → arrumar → escrever → salvar.

## Arquivos

| Arquivo | Papel |
|---|---|
| `site/poster-core.js` | as regras, sem interface: formatos, grade, encaixe, composições, recorte, desfazer |
| `site/poster-render.js` | o desenho. A prévia e o arquivo exportado passam pelo mesmo código |
| `site/poster-print.js` | a foto revelada: papel, contorno do negativo e medidas |
| `site/poster-fonts.js` | as cinco famílias, as cópias instaladas e as alternativas livres |
| `site/poster-store.js` | projetos e fotos no IndexedDB |
| `site/poster-heic.js` | conversão de HEIC, num worker |
| `site/poster.js`, `site/poster.css` | estado, gestos, painéis e aparência |
| `test/site/poster_core.test.mjs`, `poster_print.test.mjs` | testes das regras: `node --test "test/site/*.test.mjs"` |

`camera.js` só carrega o editor quando ele é aberto, então a câmera não fica mais pesada.

## Formatos

| Formato | Tamanho | Módulos |
|---|---|---|
| Story 9:16 | 1080 × 1920 | 4 × 8 |
| Feed 4:5 (padrão) | 1080 × 1350 | 4 × 6 |
| Feed 3:4 (opcional) | 1080 × 1440 | 4 × 6 |

- Cada formato é uma prancheta própria. Ao trocar pela primeira vez, a composição é refeita para a nova folha, sem cortar a anterior. Depois disso, as duas seguem independentes.
- O 3:4 entrou porque guias de 2026 (Buffer, Metricool e outros) o listam como aceito no feed desde 2025. Não encontrei a confirmação numa página da própria Meta, e as fontes divergem sobre qual proporção é a melhor. Por isso o 4:5 continua como padrão.
- A área segura do Story (250 px em cima e embaixo) é aproximada: é o valor mais citado para posts orgânicos. As composições de Story não põem texto no primeiro nem no último módulo.
- No Feed 4:5, o guia mostra o que a grade 3:4 do perfil corta dos lados.

## Grade

Referências: o site *The Swiss Grid* (Poster House) e as medidas do exemplo A0 (841 × 1189 mm, quatro colunas, linha de base 36 pt, calha 36 pt, margem 47,197 pt).

O que foi mantido e o que mudou:

- **Calha = linha de base**, como no A0. Aqui, 24 px.
- **Margem de 48 px**, duas linhas. No A0 ela é 1,31 linha. No celular a borda da tela fica colada no papel e pede mais respiro.
- **Quatro colunas** por padrão; três e seis como alternativas.
- **Cada módulo contém um número inteiro de linhas.** O valor escolhido para a linha de base é ajustado ao mais próximo que permite isso, e o painel mostra o valor real.

Todo elemento guarda um endereço na grade, não pixels. Mudar a margem move o pôster inteiro junto.

- **Fotos** ocupam colunas e módulos, e podem passar da margem até a borda do papel.
- **Textos** ocupam colunas. Na vertical, penduram as maiúsculas no topo de um módulo, apoiam a última linha no pé de um módulo, ou assentam numa linha de base.
- Com o encaixe desligado (ou com Alt apertado), a posição é livre.
- A primeira letra encosta na coluna: a folga lateral do próprio tipo é descontada.

As guias são elementos da página por cima da folha, então não têm como sair no arquivo. "Imprimir a grade no pôster" é outra coisa: desenha a grade de propósito.

## Composições

São 27, escritas à mão, com versões separadas para Story e Feed. Os cortes estão em doze avos da largura, para caírem em 3, 4 ou 6 colunas. Quando um corte não sobrevive ao número de colunas ou módulos escolhido, a composição não é oferecida. Se nenhuma couber, entra uma divisão simples em módulos.

O título cresce até preencher o espaço que a composição reserva, até a pessoa escolher um tamanho. Em foto de página inteira, os textos vão para a ponta mais calma da imagem. A cor "Automática" escolhe preto ou branco pela luminância do que está atrás.

## Fotos

- Vêm do aparelho (seletor ou arrastar e soltar) ou da Galeria, na versão revelada ou original.
- O arquivo original nunca é alterado: recorte e zoom são só números no projeto. A proporção nunca muda.
- O editor trabalha com uma cópia de até 1600 px. A exportação lê a foto inteira de novo, uma de cada vez.
- **HEIC:** o Safari abre direto. Nos outros, a [libheif](https://github.com/catdad-experiments/libheif-js) (LGPL-3.0, `site/vendor/libheif/`) converte dentro do navegador, e só é baixada quando alguém escolhe um HEIC.
- Nada é enviado a servidor nenhum.

## Foto revelada

Em Fotos, "Tratamento fotográfico" tem duas opções por foto: **Original** e **Foto revelada**. A segunda mostra a foto como uma cópia ampliada em papel, com a borda do negativo aparecendo. "Revelar todas as fotos" e "Todas ao original" valem para o pôster inteiro.

As medidas vieram de oito cópias de referência, em porcentagem do lado menor:

| Camada | Referências | Padrão do app |
|---|---|---|
| Papel | margem de 2 a 4%; cor entre `#EBECE8` e `#FAF9F6` | 2,5 a 3,1%, diferente em cada lado; `#F6F4EF` a `#F0EEE7` |
| Contorno preto | 0,4 a 1,2% num lado comprido, 1,2 a 1,4% no outro, 1 a 3,7% nos curtos | 0,65 / 1,35 / 1,65 / 1,25% |
| Luz vazada | fio âmbar entre o preto e o papel, mais forte nos lados curtos | igual |

- A irregularidade fica quase toda nos lados curtos: um degrau entre 30% e 70% da largura, como o de um porta-negativo limado à mão. Os lados compridos são quase retos.
- Uma cópia deitada é a cópia em pé girada um quarto de volta.
- **Fino** e **Marcado** só mudam a espessura do preto. São os extremos das referências.
- Cada foto tem a sua borda, calculada a partir do id da camada. Ela é sempre a mesma: não muda ao mover, desligar e religar, ou reabrir.
- O papel ocupa exatamente o quadro da grade. Com "Foto inteira", ele acompanha a forma da foto, dentro do quadro.
- No projeto, isso é só `print: {preset, seed}` na camada. Sem esse campo, a foto é desenhada como sempre foi. A imagem original não é lida nem gravada de outro jeito.
- Não há textura nem imagem de moldura: o contorno é vetorial, e o tamanho final não perde definição.

## Fundo

Branco (`#FFFFFF`) e Preto (`#000000`) são as opções principais; as outras cores ficam logo abaixo. Trocar o fundo só troca o fundo. Um texto na cor "Automática" que viraria junto fica com a cor que tinha, e se ele sumir no fundo novo o painel oferece "Ajustar a cor dos textos".

## Onde fica salvo

Os projetos têm um banco próprio, `vintage-camera-posters`. O banco da Galeria não muda de versão nem de estrutura.

- Uma foto da Galeria entra por referência, sem cópia. Se ela for apagada da Galeria, os pôsteres que a usam ficam com uma cópia antes.
- O mesmo arquivo do aparelho, usado duas vezes, é guardado uma vez só.
- Fotos que nenhum projeto usa são apagadas ao abrir o editor.
- O salvamento é automático. Limpar os dados do navegador apaga tudo.

## Salvar

São três destinos diferentes:

| Botão | O que faz |
|---|---|
| **Salvar na galeria** | abre a folha do sistema com o arquivo (Web Share); a pessoa escolhe Salvar Imagem, Fotos ou Galeria |
| **Baixar imagem** | download comum |
| **Guardar na Galeria do Vintage Camera** | cópia dentro do app |

Limites que não dependem deste código:

- Uma página web não consegue gravar direto em Fotos. O destino é escolhido na folha do sistema, e o navegador não informa qual foi. Por isso a mensagem nunca diz "salvo em Fotos".
- No Android, a folha só mostra os apps que aceitam imagens. Se nenhum for a galeria, o caminho é Baixar imagem.
- Sem `navigator.canShare({ files })`, Baixar imagem vira o botão principal, com a explicação.

A imagem é gerada antes do toque, porque o Safari recusa `share()` depois de uma espera. O tamanho é lido do próprio arquivo (cabeçalho PNG ou JPEG) e a exportação falha se não for o exato.

## Fontes

Futura, Times New Roman, Helvetica, Bodoni e Century são comerciais. Nenhum arquivo delas está no repositório nem no site. O editor pede a cópia instalada ao navegador, com `local()` e o nome exato da fonte; se ela não existe, usa uma alternativa livre e diz qual:

| Família | Alternativa servida | Licença |
|---|---|---|
| Helvetica | TeX Gyre Heros | GUST Font License |
| Times New Roman | TeX Gyre Termes | GUST Font License |
| Century | TeX Gyre Schola | GUST Font License |
| Futura | Jost | SIL OFL 1.1 |
| Bodoni | Bodoni Moda | SIL OFL 1.1 |

- As licenças estão em `site/fonts/licenses/`. As TeX Gyre só mudaram de formato (OTF para WOFF2), sem alterar os desenhos.
- iPhone e Mac trazem Helvetica Neue, Futura, Times New Roman e Bodoni 72, então ali a fonte costuma ser a original. No Android, quase sempre a alternativa.
- O mesmo projeto pode sair diferente em outro aparelho, com outras fontes instaladas.
- Algumas cópias instaladas não têm acentos (por exemplo, Futura Cyrillic). O editor testa isso, completa com a alternativa e avisa.

## Teclado

Setas movem um módulo (fotos) ou uma coluna e uma linha (textos); com Shift, mudam o tamanho. `[` e `]` trocam o elemento selecionado. Enter edita o texto ou o enquadramento. Delete remove. Ctrl/⌘ + Z, Shift + Z, D e S: desfazer, refazer, duplicar e salvar.
