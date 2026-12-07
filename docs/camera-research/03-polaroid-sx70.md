# Polaroid SX-70

1970s · Instantânea integral (reflex dobrável)

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Produção | 1972–1981 (briefing; Wikipedia) | S1 | via busca | média |
| Lente | 116 mm f/8, 4 elementos, vidro | S1, S3 | "4-element 116 mm f/8" | alta |
| Foco mínimo | 10,4 pol. (26,4 cm), foco manual | S2 | "focusing down to 10.4"" | média |
| Obturador | 1/175 s a 10 s (eletrônico, automático) | S1, S3 | "10s - 1/175s"; a B&H lista outra faixa | média |
| Abertura automática | f/8 a f/22 (exposição programada) | via busca | outras fontes citam f/90 ou f/96 (com flash) | baixa |
| Filme | SX-70 integral, ISO 160 atual; câmera calibrada para ISO 100 | S4 | "Polaroid SX-70 cameras are calibrated for 100 ASA film" | alta |
| Compensação | 1/3 para 'darken'; sol forte: 2/3; sombra: meio; flash: meio | S4 | orientação do suporte Polaroid | alta |
| Flash | sem flash embutido no modelo padrão (barra de flash externa) | briefing | não confirmado em fonte lida | média |

## Parâmetros implementados

Arquivo: [`parameters/polaroid-sx70.json`](parameters/polaroid-sx70.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | imagem ~79×79 mm em moldura branca com base larga |
| `optics` | fact |  |
| `exposure` | fact | ISO 160 numa câmera de ISO 100 dá +2/3 EV; a roda vem 1/3 para darken como manda a Polaroid → resultado +1/3 EV (cada marca vale 1/3 EV: approximation) |
| `flash` | fact |  |
| `render.tone` | tuned |  |
| `render.color` | tuned | sombras frias e verdes, altas luzes quentes: aparência do integral atual, sem medição |
| `render.lens` | tuned |  |
| `render.grain` | tuned |  |
| `render.detail` | tuned |  |
| `render.develop` | tuned | a revelação real leva minutos; o app comprime em 12 s e diz isso na tela |

| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (`docs/camera-research/known-limitations.md#validação`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
