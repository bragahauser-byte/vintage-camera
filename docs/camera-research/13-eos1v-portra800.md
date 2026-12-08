# 13 · Canon EOS-1V — Portra 800

Configuração do catálogo modular: corpo **Canon EOS-1V**, lente **Canon EF 50mm f/1.4 USM**, quadro **24×36 mm**, emulsão **Kodak Portra 800**, digitalização **laboratório (inversão neutra)**.
Fonte única: [`tool/research/catalog.mjs`](../../tool/research/catalog.mjs) e [`film-data/film-data.json`](../../tool/research/film-data/film-data.json); composição em [`site/compose.js`](../../site/compose.js). Fontes acessadas em 2026-12-08.

## Especificação

| Item | Valor | Fonte | Evidência | Confiança |
|---|---|---|---|---|
| Corpo · Lançamento | março de 2000, ¥270.000 | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Obturador | plano focal vertical, 30 s a 1/8000 s em 1/3, X 1/250 s | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Medição | TTL abertura máxima, fotocélula de silício de 21 zonas: avaliativa, parcial (~8,5%), spot central (~2,4%), spot no ponto AF, multi-spot, ponderada ao centro | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Faixa de medição | EV 0–20 (ISO 100, 50 mm f/1.4) | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Modos | Programa (deslocável), Tv, Av, DEP, flash E-TTL/A-TTL/TTL, Manual, Bulb | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · ISO | 6–6400 (DX 25–5000) | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Compensação | ±3 stops em 1/3; AEB ±3 | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · AF | TTL-AREA-SIR, 45 pontos, EV 0–18 | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Avanço | motor; 10 qps com PB-E2 | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Corpo · Montagem | Canon EF: a lente não faz parte do corpo | [C1V](https://global.canon/en/c-museum/product/film218.html) | ficha | alta |
| Filme · ISO | 800 luz do dia; 250 (80B), 200 (80A) | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Processo | C-41; push 1 (EI 1600) e push 2 (EI 3200) com curvas publicadas | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Log H de referência | −1,74 lux·s | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Cartão cinza (vermelho) | 0,75–0,95 (EI 800), 0,85–1,05 (push 1), 0,95–1,15 (push 2) | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Print Grain Index 135 | 48 (4×6), 70 (8×10), 99 (16×20) | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Print Grain Index 120 (6×6) | 36 (4×6), 48 (8×10), 70 (16×20) | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Pouca luz | 'best-in-class underexposure latitude'; 'ideal for long lenses and low light' | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta |
| Filme · Pele | 'natural skin tone reproduction' | [K4040](https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf) | ficha | alta (declaração do fabricante) |

## O que pode ser trocado

- Emulsões compatíveis (formato 135): Portra 400, Portra 800, Gold 200, Superia X-TRA 400, CineStill 400D
- Lentes (montagem EF): EF 50 f/1.4, EF 50 f/1.8 II, EF 35 f/2, EF 85 f/1.8, EF 24-70L @40. A lente usada fica registrada em cada foto.

## Parâmetros derivados (perfil padrão)

Arquivo: [`parameters/eos1v-portra800.json`](parameters/eos1v-portra800.json).

| Parâmetro | Valor | basis |
|---|---|---|
| Curvas características | Portra 800 | fact: digitalizadas da ficha técnica |
| Gama R/G/B (−1 a +1 log H) | 0.502 / 0.532 / 0.587 | derived |
| Matriz espectral (camadas × sRGB) | 0.8929 / 0.1029 / 0.0042 / 0.0043 / 0.891 / 0.1046 / 0.0032 / 0.0071 / 0.9897 | derived (aproximação de espectros em caixa) |
| MTF50 R/G/B (ciclos/mm) | 34 / 55.4 / 73.5 | derived da MTF publicada |
| Granulação RMS (48 µm) | 0.0047 | derived |
| Correção do laboratório (stops sub/sobre) | 3 / 4 | approximation |
| Interimagem (saturação entre camadas) | 0.15 | tuned |
| Programa de exposição | f/1.4 50⁻¹ s → f/22 8000⁻¹ s | approximation |

Program AE (deslocável) na ficha; a linha de programa não é publicada. O app usa uma reta de (abertura máxima, 1/focal s) a (f/22, 1/8000 s); abaixo dela abre o tempo até 30 s

## Limitações

Ver [known-limitations.md](known-limitations.md#catálogo-modular-e-emulsões). Nenhuma comparação A/B com fotos reais desta configuração foi feita ainda: as curvas e a granulação são dos fabricantes; a digitalização e a interimagem são escolhas (tuned).
