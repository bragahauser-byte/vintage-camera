# 14 · Olympus 35 SP — CineStill 400D

Configuração do catálogo modular: corpo **Olympus 35 SP**, lente **Olympus G.Zuiko 42mm f/1.7 (fixa)**, quadro **24×36 mm**, emulsão **CineStill 400D (400Dynamic)**, digitalização **laboratório (inversão neutra)**.
Fonte única: [`tool/research/catalog.mjs`](../../tool/research/catalog.mjs) e [`film-data/film-data.json`](../../tool/research/film-data/film-data.json); composição em [`site/compose.js`](../../site/compose.js). Fontes acessadas em 2026-12-08.

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Corpo · Formato | 24 × 36 mm | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Lente | G. Zuiko f/1.7 42 mm, 7 elementos em 5 grupos | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Obturador | Seiko programado EE, mecanismo flash-manual | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Automático | EV 5,5–17 (ASA 100), 1/15–1/250 s, f/1.7–f/22, com trava do obturador fora da faixa | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Manual | EV 3–17; B, 1–1/500 s; f/1.7–16 | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Medição | CdS no corpo, dupla: média (20°) e spot (6°) | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Foco | telêmetro; 0,85 m ao infinito | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · ISO | ASA 25–800 | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Flash | GN 10–80 (m), flashmatic, sincronismo X | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Corpo · Bateria | PX625 1,3 V (mercúrio) | [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf) | ficha | alta |
| Filme · ISO | EI 400 luz do dia; 200–800 sem push | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Push | até 3 stops (EI 400–1000 com push 1, 800–1600 push 2, 1000–2000 push 3) | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Processo | C-41 (também ECN-2 completo, FAQ) | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm), [CSFAQ](https://cinestillfilm.com/pages/frequently-asked-questions) | ficha | alta |
| Filme · Remjet | 'never had a rem-jet layer'; revestimento antiestático que sobrevive ao processo | [CSFAQ](https://cinestillfilm.com/pages/frequently-asked-questions), [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Halation | brilho vermelho na camada sensível ao vermelho, nas altas luzes superexpostas e em foco | [CSFAQ](https://cinestillfilm.com/pages/frequently-asked-questions), [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Base | acetato | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Formatos | 135, 120 e 4×5 | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | alta |
| Filme · Aparência | 'soft color palette with natural saturation and rich, warm skin tones' | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm) | ficha | média (texto de marketing) |
| Filme · Origem da emulsão | a CineStill não confirma estoque de origem ('not simply repackaged motion picture film') | [CSFAQ](https://cinestillfilm.com/pages/frequently-asked-questions) | ficha | alta |
| Filme · Dados técnicos | nenhuma curva, MTF ou RMS publicada | [CS400D](https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm), [CSFAQ](https://cinestillfilm.com/pages/frequently-asked-questions) | ficha | alta |

## O que pode ser trocado

- Emulsões compatíveis (formato 135): Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D
- Lente: fixa (Olympus G.Zuiko 42mm f/1.7 (fixa))

## Parâmetros derivados (perfil padrão)

Arquivo: [`parameters/om35sp-cinestill400d.json`](parameters/om35sp-cinestill400d.json).

| Parâmetro | Valor | basis |
|---|---|---|
| Curvas características | portra400 (substituto) | substitute: curvas de portra400 (o fabricante não publica) |
| Gama R/G/B (−1 a +1 log H) | 0.536 / 0.554 / 0.634 | derived |
| Matriz espectral (camadas × sRGB) | 0.8528 / 0.1353 / 0.0119 / 0.0207 / 0.8195 / 0.1598 / 0.0064 / 0.0097 / 0.9839 | derived (aproximação de espectros em caixa) |
| MTF50 R/G/B (ciclos/mm) | 39.5 / 60.9 / 72.4 | substitute: MTF de portra400 |
| Granulação RMS (48 µm) | 0.004 | substitute |
| Correção do laboratório (stops sub/sobre) | 2 / 3 | approximation |
| Interimagem (saturação entre camadas) | 0.1 | tuned |
| Halation (limiar, raio, força) | 2.5 stops sobre o cinza, 0.18 mm, 0.55 | tuned |
| Programa de exposição | f/1.7 14.999925⁻¹ s → f/22 250⁻¹ s | fact |

Auto: EV 5,5–17 (ASA 100), 1/15–1/250 s, f/1.7–f/22 acoplados; fora dessa faixa a foto sai sub ou superexposta (o app não simula o modo manual nem a trava do obturador)

## Limitações

Ver [known-limitations.md](known-limitations.md#catálogo-modular-e-emulsões). Nenhuma comparação A/B com fotos reais desta configuração foi feita ainda: as curvas e a granulação são dos fabricantes; a digitalização e a interimagem são escolhas (tuned).
