# Corpos, lentes e filmes: compatibilidade

Gerado por `node tool/research/build.mjs` a partir de [`catalog.mjs`](../../tool/research/catalog.mjs). As regras são as do mundo real: formato do filme (135 ou 120), faixa de ISO que o corpo aceita, montagem da lente.

## Corpos × filmes

| Corpo | Formato | ISO aceito | Filmes do catálogo que entram | Lente |
|---|---|---|---|---|
| Canon EOS-1V | 135 | 6–6400 | Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D | EF |
| Olympus 35 SP | 135 | 25–800 | Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D | fixa |
| Médio formato 120 (corpo não especificado) | 120 | 6–6400 | Portra 400, Portra 800, Gold 200, CineStill 400D | fixa |
| 35 mm genérico (corpo não especificado) | 135 | 6–6400 | Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D | fixa |
| Contax T2 | 135 | 25–5000 | Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D | — |
| LOMO LC-A | 135 | 25–400 | Portra 400, Gold 200, Superia X-TRA 400, CineStill 400D | — |

Não recebem filmes do catálogo: brownie-hawkeye-flash (filme 620); instamatic-104 (cartucho 126); polaroid-sx70 (filme integral); kodak-funsaver (descartável, filme selado de fábrica); olympus-mju-ii (não verificamos a faixa DX numa fonte lida); sony-ccd-tr55, canon-sd1000, fujifilm-f30 (vídeo e digital).

O Superia X-TRA 400 só existe em 135 na folha lida (AF3-0217E), então não aparece nos corpos 120.

## Lentes

| Lente | Montagem | Construção | Distorção | Vinheta (aberta) | AC lateral | Fontes |
|---|---|---|---|---|---|---|
| Canon EF 50mm f/1.4 USM | EF | 7 elementos / 6 grupos | 1.1% | 2.7 EV | 0.5 px | construction: fact [EF50_14](https://global.canon/en/c-museum/product/ef318.html); distortionPct: fact [PZ50_14](https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html); vignetteEv: fact [PZ50_14](https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html); clearStops: approximation [PZ50_14](https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html) ('needs f/2.8 or beyond'); caPx: approximation [PZ50_14](https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html) ('nothing to worry about': sem número); edgeSoft: approximation [PZ50_14](https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html) (centro 'very good', cantos 'soft' em f/1.4) |
| Canon EF 50mm f/1.8 II | EF | 6 elementos / 5 grupos | 1.2% | 3 EV | 0.6 px | construction: fact [EF50_18](https://global.canon/en/c-museum/product/ef295.html); distortionPct: fact [PZ50_18](https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html); vignetteEv: fact [PZ50_18](https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html); clearStops: approximation [PZ50_18](https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html) ('not visible from f/4'); caPx: fact [PZ50_18](https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html) (~0,6 px); edgeSoft: approximation [PZ50_18](https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html) (bordas 'relatively soft' em f/1.8) |
| Canon EF 35mm f/2 | EF | 7 elementos / 5 grupos | 1.4% | 2.2 EV | 0.7 px | construction: fact [EF35](https://global.canon/en/c-museum/product/ef293.html); distortionPct: fact [PZ35](https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html); vignetteEv: fact [PZ35](https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html) ('more than 2.2EV'); clearStops: approximation [PZ35](https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html) ('well controlled from about f/4'); caPx: fact [PZ35](https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html) (~0,7 px); edgeSoft: approximation [PZ35](https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html) (bordas 'weaker (but still good)') |
| Canon EF 85mm f/1.8 USM | EF | 9 elementos / 7 grupos | 0.24% | 1.7 EV | 0.3 px | construction: fact [EF85](https://global.canon/en/c-museum/product/ef313.html); distortionPct: fact [PZ85](https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html); vignetteEv: fact [PZ85](https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html); clearStops: approximation [PZ85](https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html) ('a non-issue by f/4'); caPx: approximation [PZ85](https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html) ('basically a non-issue': sem número); edgeSoft: approximation [PZ85](https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html) ('very good resolution figures across the image field') |
| Canon EF 24-70mm f/2.8L USM (a 40 mm) | EF | 16 elementos / 13 grupos | 0.7% | 1.2 EV | 1 px | construction: fact [EF2470](https://global.canon/en/c-museum/product/ef372.html); distortionPct: fact [PZ2470](https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html) (0,7% a 40 mm); vignetteEv: approximation [PZ2470](https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html) (a 40 mm 'far from being insignificant at f/2.8'; só há número a 24 mm: ~2 EV); clearStops: approximation [PZ2470](https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html) (f/4 resolve quase tudo a 40 mm); caPx: fact [PZ2470](https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html) ('do not exceed 1px'); edgeSoft: approximation [PZ2470](https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html) |
| Olympus G.Zuiko 42mm f/1.7 (fixa) | fixa | 7 elementos / 5 grupos | 0.6% | 1.5 EV | 0.8 px | construction: fact [O35](https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf); distortionPct: tuned (sem teste publicado lido); vignetteEv: tuned (sem teste publicado lido); clearStops: tuned; caPx: tuned; edgeSoft: tuned (lente rápida de 1969, sem MTF publicada) |
| Lente não especificada (óptica neutra) | qualquer | — | 0% | 0 EV | 0 px | optics: fact: o corpo e a lente não foram definidos; o app não aplica distorção, vinheta nem aberração de nenhuma lente |

AC lateral em px na borda de um arquivo full frame de 5616 px (5D Mark II, como nos testes do photozone). A vinheta cai com o diafragma: some em `clearStops` stops (leitura do texto das resenhas).
