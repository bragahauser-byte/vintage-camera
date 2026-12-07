# LOMO LC-A (original)

1980s · Filme 35 mm (135)

Fontes acessadas em 2026-12-07. Os códigos das fontes estão em [README.md](README.md#bibliografia-acessada-em-07122026).

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Lente | Minitar-1 32 mm f/2.8, fixa | L1, L2 | "Minitar 1 32mm f/2.8" | alta |
| Aparência da lente | nitidez, contraste e vinheta forte | via busca | "noted for its sharpness, contrast and heavy vignetting" | média |
| Foco | por zonas: 0,8 m, 1,5 m, 3 m e infinito | via busca | "clicks at 0.8, 1.5, 3m & infinity" | média |
| Obturador | automático 2 s a 1/500 s; 1/60 s no manual | L1 | LC-A+ (outra câmera) lista 1/500 a ilimitado | média |
| Sensibilidade | ISO 25–400 | L1 | "Film speed 25-400"; ISO 100–1600 é do LC-A+ | média |
| Flash | por sapata, sem flash embutido | briefing | não confirmado em fonte lida | média |

## Parâmetros implementados

Arquivo: [`parameters/lomo-lc-a.json`](parameters/lomo-lc-a.json). Origem de cada bloco:

| Bloco | basis | Nota |
|---|---|---|
| `format` | fact | 24×36 mm |
| `optics` | fact |  |
| `exposure` | fact | ISO 200 = negativo colorido de consumo (escolha do app, dentro de 25–400) |
| `flash` | fact |  |
| `render.tone` | tuned |  |
| `render.color` | tuned | saturação e contraste altos citados em fonte; valores tuned |
| `render.lens` | tuned | vinheta forte e de borda dura, não circular; sem medição |
| `render.grain` | tuned |  |
| `render.detail` | tuned |  |

| basis | significa |
|---|---|
| fact | está em fonte citada abaixo |
| derived | calculado a partir de fatos (fórmula na nota) |
| approximation | fontes divergem ou dão uma faixa; o valor fica dentro dela |
| tuned | escolha visual sem medição; pendente de A/B controlado |

## O que falta para subir a confiança

- Ler a fonte primária que ficou inacessível (ver a tabela no README).
- Fotografar as cenas de teste (`docs/camera-research/known-limitations.md#validação`) e comparar lado a lado com amostras legítimas desta câmera, com histograma e ΔE2000 na carta de cor.
