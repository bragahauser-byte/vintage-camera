# Sony Handycam CCD-TR55

1980s · Video8 (fita 8 mm), filmadora analógica

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lançamento | anunciada em 31/05/1989, ¥160.000 | H1, H2, via busca | datas e preço citados pela SHMJ / Obsolete Sony | média |
| Formato | Video8 (não Hi8) | H1, via busca | "Hi8 tape cannot be played" | alta |
| Sensor | CCD de 270.000 pixels, mais de 240 linhas de resolução | H1, via busca | "270,000-pixel CCD that delivered more than 240 lines" | média |
| Lente | zoom óptico 6×, AF e exposição automática | H1, via busca | "6x optical zoom" | média |
| Áudio | AFM mono | H1, H3 | "AFM-Hi-Fi monaural" | média |
| Peso | 790 g com bateria e fita | H1, via busca | "790 grams" | média |
| Video8 (formato) | luminância FM 4,2–5,4 MHz (1,2 MHz); croma em subportadora baixa | H3 | artigo '8 mm video format' | média |
| Resolução horizontal Video8 | ~280 linhas (NTSC) segundo o vhs-decode; a SHMJ diz >240 para a câmera | H3, H4 | fontes divergem | baixa |
| NTSC / PAL | não confirmado para este modelo; o app usa NTSC (29,97 qps, 480 linhas) | — | manual Sony inacessível | baixa |

## Parâmetros implementados

Arquivo: [`parameters/sony-ccd-tr55.json`](parameters/sony-ccd-tr55.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 4:3 |
| `optics` | fact |  |
| `exposure` | fact | vídeo NTSC: obturador no máximo 1/60 s por campo; com pouca luz o ganho (AGC) sobe em vez do tempo: o ruído vem do lowLight do vídeo. Abertura f/1.6–f/16: approximation |
| `flash` | fact |  |
| `video` | approximation | luma entre 240 e 280 linhas (fontes); croma ~1/6 da luma por ser subportadora de banda estreita (tuned); NTSC por falta de confirmação regional |
| `render.tone` | tuned |  |
| `render.color` | tuned |  |
| `render.lens` | tuned |  |
| `render.grain` | tuned |  |
| `render.sharpen` | tuned | realce de borda de filmadora; sem medição |
| `render.detail` | derived | 720×480 NTSC D1 como recipiente do quadro |

| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (`docs/camera-research/known-limitations.md#validação`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
