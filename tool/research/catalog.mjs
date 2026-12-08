// Modular catalogue: camera body, lens, frame (format), emulsion, process,
// scan, exposure and flash are separate pieces. A "configuration" is one
// combination of them; the user can swap the pieces that are really
// interchangeable (a lens on an EF mount, any 135 film in a 35 mm body).
//
// `node tool/research/build.mjs` reads this file and film-data/film-data.json
// and writes docs/camera-research/parameters/catalog.json (what the site
// loads) plus the configuration profiles used by the tests. The composition
// itself (catalogue → engine profile) is site/compose.js, shared by the site
// and the build.
//
// Every value carries a basis, as in cameras.mjs:
//   fact          stated by a source (code in `sources`)
//   derived       computed from facts (formula in the note)
//   approximation sources disagree or only describe it in words; the value is
//                 inside what they say
//   substitute    the source publishes nothing for this; a documented stand-in
//                 from another product is used and listed in known-limitations
//   tuned         chosen by eye, not measured

export const ACCESS2 = "2026-12-08"

// ── sources ──────────────────────────────────────────────────────────────────
export const sources = {
  K4050: { title: "Kodak Professional Portra 400 — Technical Data E-4050", edition: "jan. 2025", url: "https://www.kodakprofessional.com/sites/default/files/2025-07/e4050.pdf" },
  K4040: { title: "Kodak Professional Portra 800 — Technical Data E-4040", edition: "jan. 2025", url: "https://kodakprofessional.com/sites/default/files/2025-07/e4040.pdf" },
  K7022: { title: "Kodak Gold 200 — Technical Data E-7022", edition: "jun. 2023 (Revised 06-23)", url: "https://www.kodakprofessional.com/sites/default/files/wysiwyg/pro/resources/E7022%20Gold%20tech%20sheet.pdf" },
  K7022old: { title: "Kodak Gold 200 — E-7022 no endereço do briefing", edition: "—", url: "https://www.kodak.com/global/plugins/acrobat/en/consumer/products/techInfo/e7022/E7022.pdf", note: "HTTP 404 em 08/12/2026; usamos a revisão de 2023 acima" },
  KG120: { title: "Kodak Professional Gold 120 FAQs", edition: "2022", url: "https://www.kodakprofessional.com/sites/default/files/wysiwyg/pro/resources/Kodak%20Professional%20Gold%20120%20FAQs.pdf" },
  KGOLD: { title: "Kodak Gold 200 — página do produto", edition: "acesso 08/12/2026", url: "https://www.kodak.com/en/still-film/product/consumer/gold-200-film/" },
  F0217: { title: "Fujifilm Product Information Bulletin — Fujicolor Superia X-TRA 400 [CH] AF3-0217E", edition: "KAMIQ-06.10", url: "https://asset.fujifilm.com/www/ie/files/2019-09/af234c58ab3d3b67b41cde22b1155309/films_superia-xtra400_datasheet_01.pdf" },
  FBR: { title: "Fujifilm Brasil — Superia X-TRA 400, especificações", edition: "acesso 08/12/2026", url: "https://www.fujifilm.com/br/pt-br/consumer/films/consumer-film/superia-400/specifications" },
  CS400D: { title: "CineStill 400Dynamic 35 mm — página do produto", edition: "acesso 08/12/2026", url: "https://cinestillfilm.com/collections/the-400d-film-family/products/400dynamic-35mm" },
  CSFAQ: { title: "CineStill — Frequently Asked Questions", edition: "acesso 08/12/2026", url: "https://cinestillfilm.com/pages/frequently-asked-questions" },
  C1V: { title: "Canon Camera Museum — EOS-1V", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/film218.html" },
  C1Vman: { title: "Canon EOS-1V Instruction Manual (Canon Europe)", edition: "PDF de 15 páginas", url: "https://files.canon-europe.com/files/soft03-48541/Manual/EOS_1V_Instruction_Manual_EN.pdf", note: "baixado; os números usados vieram da ficha do museu" },
  O35: { title: "Olympus 35 SP — Instructions (manual digitalizado)", edition: "cameramanuals.org", url: "https://www.cameramanuals.org/olympus_pdf/olympus_35sp.pdf" },
  O35e: { title: "Emulsive — Olympus 35 SP review (Matt Parry)", edition: "—", url: "https://emulsive.org/reviews/camera-reviews/olympus-camera-reviews/olympus-35-sp-by-matt-parry", note: "não lida: usada só como referência indicada no briefing" },
  EF50_14: { title: "Canon Camera Museum — EF50mm f/1.4 USM", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/ef318.html" },
  EF50_18: { title: "Canon Camera Museum — EF50mm f/1.8 II", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/ef295.html" },
  EF85: { title: "Canon Camera Museum — EF85mm f/1.8 USM", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/ef313.html" },
  EF35: { title: "Canon Camera Museum — EF35mm f/2", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/ef293.html" },
  EF2470: { title: "Canon Camera Museum — EF24-70mm f/2.8L USM", edition: "acesso 08/12/2026", url: "https://global.canon/en/c-museum/product/ef372.html" },
  PZ50_14: { title: "photozone.de — Canon EF 50mm f/1.4 USM (full format), Klaus Schroiff", edition: "nov. 2010", url: "https://www.photozone.de/canon_eos_ff/564-canon50f14ff@start=1.html" },
  PZ50_18: { title: "photozone.de — Canon EF 50mm f/1.8 II (full format)", edition: "fev. 2009", url: "https://www.photozone.de/canon_eos_ff/415-canon_50_18_ff@start=1.html" },
  PZ85: { title: "photozone.de — Canon EF 85mm f/1.8 USM (full format)", edition: "mar. 2009", url: "https://www.photozone.de/canon_eos_ff/419-canon_85_18_5d@start=1.html" },
  PZ35: { title: "photozone.de — Canon EF 35mm f/2 (full format)", edition: "abr. 2009", url: "https://www.photozone.de/canon_eos_ff/428-canon_35_2_5d@start=1.html" },
  PZ2470: { title: "photozone.de — Canon EF 24-70mm f/2.8L USM (full format)", edition: "jun. 2010", url: "https://www.photozone.de/canon_eos_ff/528-canon2470f28ff@start=1.html" },
}

// ── frames ───────────────────────────────────────────────────────────────────
// image area actually exposed; nominal 120 sizes vary a little by camera body
export const frames = {
  "135": { name: "24×36 mm", format: "135", mm: [36, 24], basis: "fact" },
  "120-645": { name: "6×4,5", format: "120", mm: [56, 41.5], basis: "approximation", note: "quadro útil típico 56 × 41,5 mm; varia por corpo" },
  "120-66": { name: "6×6", format: "120", mm: [56, 56], basis: "approximation", note: "quadro útil típico 56 × 56 mm" },
  "120-67": { name: "6×7", format: "120", mm: [69.5, 56], basis: "approximation", note: "quadro útil típico 56 × 69,5 mm" },
  "120-69": { name: "6×9", format: "120", mm: [84, 56], basis: "approximation", note: "quadro útil típico 56 × 84 mm" },
}

// ── lenses ───────────────────────────────────────────────────────────────────
// optics: distortionPct (+ barrel), vignetteEv at full aperture in the corner,
// clearStops (stops down until the falloff is "a non-issue" in the review),
// caPx (lateral CA, px at the border of a 21 MP full-frame file, 5616 px wide),
// edgeSoft (0–1, how much softer borders are wide open, from the review text)
export const lenses = [
  {
    id: "ef-50-14", name: "Canon EF 50mm f/1.4 USM", short: "EF 50 f/1.4", mount: "EF", focalMm: 50, maxAperture: 1.4, minAperture: 22,
    construction: "7 elementos / 6 grupos", minFocusM: 0.45, year: 1993,
    optics: { distortionPct: 1.1, vignetteEv: 2.7, clearStops: 2.0, caPx: 0.5, edgeSoft: 0.6 },
    basis: { construction: "fact EF50_14", distortionPct: "fact PZ50_14", vignetteEv: "fact PZ50_14", clearStops: "approximation PZ50_14 ('needs f/2.8 or beyond')", caPx: "approximation PZ50_14 ('nothing to worry about': sem número)", edgeSoft: "approximation PZ50_14 (centro 'very good', cantos 'soft' em f/1.4)" },
  },
  {
    id: "ef-50-18", name: "Canon EF 50mm f/1.8 II", short: "EF 50 f/1.8 II", mount: "EF", focalMm: 50, maxAperture: 1.8, minAperture: 22,
    construction: "6 elementos / 5 grupos", minFocusM: 0.45, year: 1990,
    optics: { distortionPct: 1.2, vignetteEv: 3.0, clearStops: 1.5, caPx: 0.6, edgeSoft: 0.7 },
    basis: { construction: "fact EF50_18", distortionPct: "fact PZ50_18", vignetteEv: "fact PZ50_18", clearStops: "approximation PZ50_18 ('not visible from f/4')", caPx: "fact PZ50_18 (~0,6 px)", edgeSoft: "approximation PZ50_18 (bordas 'relatively soft' em f/1.8)" },
  },
  {
    id: "ef-35-2", name: "Canon EF 35mm f/2", short: "EF 35 f/2", mount: "EF", focalMm: 35, maxAperture: 2, minAperture: 22,
    construction: "7 elementos / 5 grupos", minFocusM: 0.25, year: 1990,
    optics: { distortionPct: 1.4, vignetteEv: 2.2, clearStops: 2.0, caPx: 0.7, edgeSoft: 0.35 },
    basis: { construction: "fact EF35", distortionPct: "fact PZ35", vignetteEv: "fact PZ35 ('more than 2.2EV')", clearStops: "approximation PZ35 ('well controlled from about f/4')", caPx: "fact PZ35 (~0,7 px)", edgeSoft: "approximation PZ35 (bordas 'weaker (but still good)')" },
  },
  {
    id: "ef-85-18", name: "Canon EF 85mm f/1.8 USM", short: "EF 85 f/1.8", mount: "EF", focalMm: 85, maxAperture: 1.8, minAperture: 22,
    construction: "9 elementos / 7 grupos", minFocusM: 0.85, year: 1992,
    optics: { distortionPct: 0.24, vignetteEv: 1.7, clearStops: 1.2, caPx: 0.3, edgeSoft: 0.15 },
    basis: { construction: "fact EF85", distortionPct: "fact PZ85", vignetteEv: "fact PZ85", clearStops: "approximation PZ85 ('a non-issue by f/4')", caPx: "approximation PZ85 ('basically a non-issue': sem número)", edgeSoft: "approximation PZ85 ('very good resolution figures across the image field')" },
  },
  {
    id: "ef-24-70-28l", name: "Canon EF 24-70mm f/2.8L USM (a 40 mm)", short: "EF 24-70L @40", mount: "EF", focalMm: 40, maxAperture: 2.8, minAperture: 22,
    construction: "16 elementos / 13 grupos", minFocusM: 0.38, year: 2002,
    optics: { distortionPct: 0.7, vignetteEv: 1.2, clearStops: 1.0, caPx: 1.0, edgeSoft: 0.25 },
    basis: { construction: "fact EF2470", distortionPct: "fact PZ2470 (0,7% a 40 mm)", vignetteEv: "approximation PZ2470 (a 40 mm 'far from being insignificant at f/2.8'; só há número a 24 mm: ~2 EV)", clearStops: "approximation PZ2470 (f/4 resolve quase tudo a 40 mm)", caPx: "fact PZ2470 ('do not exceed 1px')", edgeSoft: "approximation PZ2470" },
    note: "zoom: o app usa a posição de 40 mm, a mais próxima da visão do celular; 24 e 70 mm ainda não são selecionáveis",
  },
  {
    id: "zuiko-42-17", name: "Olympus G.Zuiko 42mm f/1.7 (fixa)", short: "G.Zuiko 42 f/1.7", mount: "fixa", focalMm: 42, maxAperture: 1.7, minAperture: 22,
    construction: "7 elementos / 5 grupos", minFocusM: 0.85, year: 1969,
    optics: { distortionPct: 0.6, vignetteEv: 1.5, clearStops: 2.0, caPx: 0.8, edgeSoft: 0.45 },
    basis: { construction: "fact O35", distortionPct: "tuned (sem teste publicado lido)", vignetteEv: "tuned (sem teste publicado lido)", clearStops: "tuned", caPx: "tuned", edgeSoft: "tuned (lente rápida de 1969, sem MTF publicada)" },
    note: "o manual dá construção, aberturas e foco; nenhuma medição óptica foi encontrada numa fonte lida. Os valores ópticos são tuned e estão em known-limitations.md",
  },
  {
    id: "unspecified", name: "Lente não especificada (óptica neutra)", short: "lente neutra", mount: "qualquer", focalMm: null, maxAperture: 2.8, minAperture: 22,
    construction: "—", minFocusM: null, year: null,
    optics: { distortionPct: 0, vignetteEv: 0, clearStops: 1, caPx: 0, edgeSoft: 0 },
    basis: { optics: "fact: o corpo e a lente não foram definidos; o app não aplica distorção, vinheta nem aberração de nenhuma lente" },
    note: "a aparência óptica específica depende do corpo e da lente; enquanto não forem escolhidos, nenhuma é inventada",
  },
]

// ── emulsions ────────────────────────────────────────────────────────────────
// curves, sensitivity and MTF come from film-data.json (digitised from the
// sheets). Here: what is stated in words, and the documented derivations.
//   rms48: diffuse RMS granularity (density) with a 48 µm aperture at D 1.0
//   pgi135: Kodak Print Grain Index, 135 at 4×6 in (4.4×)
//   lab: how far (stops) the lab prints an off exposure back to normal
//   interimage: colour separation between layers (DIR couplers, masking) in
//               log exposure: 0 none. No sheet publishes it.
export const emulsions = [
  {
    id: "portra400", name: "Kodak Portra 400", short: "Portra 400", maker: "Kodak", iso: 400, process: "C-41", formats: ["135", "120"], balance: "luz do dia",
    pgi135: 37, pgi120: 25,
    grain: { rms48: 0.0040, basis: "approximation", note: "a Kodak publica PGI, não RMS ('cannot be compared to rms granularity'). Âncora: mesmo RMS do Superia X-TRA 400 (4), o outro ISO 400 de grão fino com dado publicado. Os outros filmes Kodak escalam a partir daqui pela regra de 4 PGI = 1 diferença perceptível" },
    lab: { under: 3, over: 4, basis: "approximation", note: "a ficha descreve latitude ampla mas não dá número; ver curva: reta de −1,2 a +1,9 log H em torno do cinza" },
    interimage: { value: 0.18, basis: "tuned", note: "ficha: 'exceptional color saturation' e 'natural skin tones'; DIR couplers citados, sem número" },
    warmth: { value: 0.0, basis: "tuned" },
    facts: [
      ["ISO", "400 luz do dia; 125 (80B), 100 (80A)", "K4050", "alta"],
      ["Processo", "C-41 (Flexicolor)", "K4050", "alta"],
      ["Base", "0,10 mm ESTAR em 135 e 120", "K4050", "alta"],
      ["Log H de referência", "−1,44 lux·s", "K4050", "alta"],
      ["Cartão cinza (densidade vermelha Status M)", "0,77 a 0,87", "K4050", "alta"],
      ["Print Grain Index 135", "37 (4×6), 59 (8×10), 89 (16×20)", "K4050", "alta"],
      ["Print Grain Index 120 (6×6)", "25 (4×6), 37 (8×10), 59 (16×20)", "K4050", "alta"],
      ["Reciprocidade", "sem correção de 1/10000 a 1 s", "K4050", "alta"],
      ["Tecnologia", "T-GRAIN, antenna dye sensitization, DIR couplers, 'KODAK VISION Film Technology'", "K4050", "alta"],
      ["Curvas", "características, sensibilidade espectral, densidade espectral dos corantes, MTF (vetoriais, extraídas do PDF)", "K4050", "alta"],
      ["Observação", "as figuras da página 4 levam os códigos E4040C/E4040P, os mesmos da ficha do Portra 800; os valores são diferentes dos do Portra 800, então tratamos como figuras próprias com rótulo herdado", "K4050", "média"],
    ],
  },
  {
    id: "portra800", name: "Kodak Portra 800", short: "Portra 800", maker: "Kodak", iso: 800, process: "C-41", formats: ["135", "120"], balance: "luz do dia",
    pgi135: 48, pgi120: 36,
    grain: { rms48: null, basis: "derived", note: "Portra 400 × 1,06^((48−37)/4): 6% de RMS por diferença perceptível (convenção histórica da Kodak, aproximação)" },
    lab: { under: 3, over: 4, basis: "approximation", note: "'best-in-class underexposure latitude' (ficha); push 1 e 2 têm curvas próprias" },
    interimage: { value: 0.15, basis: "tuned", note: "ficha: 'well balanced color saturation'" },
    warmth: { value: 0.0, basis: "tuned" },
    facts: [
      ["ISO", "800 luz do dia; 250 (80B), 200 (80A)", "K4040", "alta"],
      ["Processo", "C-41; push 1 (EI 1600) e push 2 (EI 3200) com curvas publicadas", "K4040", "alta"],
      ["Log H de referência", "−1,74 lux·s", "K4040", "alta"],
      ["Cartão cinza (vermelho)", "0,75–0,95 (EI 800), 0,85–1,05 (push 1), 0,95–1,15 (push 2)", "K4040", "alta"],
      ["Print Grain Index 135", "48 (4×6), 70 (8×10), 99 (16×20)", "K4040", "alta"],
      ["Print Grain Index 120 (6×6)", "36 (4×6), 48 (8×10), 70 (16×20)", "K4040", "alta"],
      ["Pouca luz", "'best-in-class underexposure latitude'; 'ideal for long lenses and low light'", "K4040", "alta"],
      ["Pele", "'natural skin tone reproduction'", "K4040", "alta (declaração do fabricante)"],
    ],
  },
  {
    id: "gold200", name: "Kodak Gold 200", short: "Gold 200", maker: "Kodak", iso: 200, process: "C-41", formats: ["135", "120"], balance: "luz do dia",
    pgi135: 44, pgi120: 33,
    grain: { rms48: null, basis: "derived", note: "Portra 400 × 1,06^((44−37)/4)" },
    lab: { under: 2, over: 3, basis: "fact", note: "'wide exposure latitude—from two stops underexposure to three stops overexposure' (E-7022)" },
    interimage: { value: 0.28, basis: "tuned", note: "ficha: 'outstanding combination of color saturation'; FAQ 120: 'warm saturated color'" },
    warmth: { value: 0.02, basis: "tuned", note: "FAQ do 120: 'warm saturated color'. Sem medição" },
    mtfSubstitute: "portra400",
    facts: [
      ["ISO", "200 luz do dia; 64 (80B), 50 (80A)", "K7022", "alta"],
      ["Latitude", "2 stops sub a 3 stops sobre", "K7022", "alta"],
      ["Log H de referência", "−1,14 lux·s", "K7022", "alta"],
      ["Cartão cinza (vermelho)", "0,85 a 1,05", "K7022", "alta"],
      ["Print Grain Index 135", "44 (4×6), 64 (8×10)", "K7022", "alta"],
      ["Print Grain Index 120 (6×6)", "33 (4×6), 44 (8×10), 64 (16×20)", "K7022", "alta"],
      ["Base", "0,10 mm ESTAR (135 e 120, segundo a revisão de 2023)", "K7022", "média"],
      ["120", "lançado em 21/03/2022; ESTAR 3,94 mil; 'warm saturated color, fine grain and high sharpness'", "KG120", "alta"],
      ["120 vs. 35 mm antigo", "o FAQ não diz que a emulsão é idêntica à do Gold 35 mm histórico; o app usa as curvas da revisão 2023, que cobre 135 e 120", "KG120, K7022", "média"],
      ["MTF", "não publicada na E-7022", "K7022", "alta"],
    ],
  },
  {
    id: "superia400", name: "Fujifilm Superia X-TRA 400", short: "Superia X-TRA 400", maker: "Fujifilm", iso: 400, process: "C-41 (CN-16)", formats: ["135"], balance: "luz do dia",
    grain: { rms48: 0.004, basis: "fact", note: "'Diffuse RMS granularity value 4', abertura de 48 µm, D 1,0 acima do mínimo (AF3-0217E)" },
    lab: { under: 2.5, over: 4, basis: "approximation", note: "'High Speed and Wide Exposure Latitude' sem número" },
    interimage: { value: 0.26, basis: "tuned", note: "a folha diz 'excellent gray balance' e 'naturally depicted skin tones', sem número; o gama das curvas já é mais alto que o do Portra" },
    warmth: { value: -0.005, basis: "tuned", note: "sem medição; versão [CH] tem máscara 'levemente avermelhada' (removida na inversão)" },
    resolvingPower: [50, 125],
    facts: [
      ["ISO", "400/27° luz do dia; 100 com 80A", "F0217, FBR", "alta"],
      ["Processo", "CN-16 ou C-41", "F0217, FBR", "alta"],
      ["Base", "triacetato de celulose, 122 µm (135)", "F0217, FBR", "alta"],
      ["Granulação RMS difusa", "4 (48 µm, D 1,0 acima do mínimo)", "F0217", "alta"],
      ["Poder de resolução", "50 linhas/mm (1,6:1), 125 linhas/mm (1000:1)", "F0217, FBR", "alta"],
      ["Cartão cinza (vermelho)", "0,75 a 0,95", "F0217", "alta"],
      ["Estrutura", "três camadas sensíveis (azul, verde, vermelha) + filtro amarelo e anti-halo; a '4ª camada' das versões antigas não aparece nesta folha", "F0217", "alta"],
      ["Reciprocidade", "sem correção de 1/4000 a 2 s; +1/3 a 4 s, +2/3 a 16 s, +1 a 64 s", "F0217", "alta"],
      ["Fluorescente", "'may result in a greenish tint… corrected during printing'", "F0217", "alta"],
      ["Log H de referência", "não publicado; derivado: −1,67 (onde a curva vermelha passa por 0,85, o meio da faixa do cartão cinza)", "F0217", "média"],
      ["Curvas", "a folha é um PDF com permissões restritas; as curvas foram traçadas da página renderizada (não do arquivo)", "F0217", "média"],
    ],
  },
  {
    id: "cinestill400d", name: "CineStill 400D (400Dynamic)", short: "CineStill 400D", maker: "CineStill", iso: 400, process: "C-41", formats: ["135", "120"], balance: "luz do dia",
    curvesSubstitute: "portra400", mtfSubstitute: "portra400", grainSubstitute: "portra400",
    grain: { rms48: 0.0040, basis: "substitute", note: "a CineStill não publica granulação; 'fine-grain' (página). Usamos o valor do Portra 400" },
    lab: { under: 2, over: 3, basis: "approximation", note: "'can be rated from 200 to 800 (without push processing)': −1 a +1 stop declarados; 'wide exposure latitude' sem número" },
    interimage: { value: 0.1, basis: "tuned", note: "página: 'soft color palette with natural saturation'" },
    warmth: { value: 0.015, basis: "tuned", note: "página: 'rich, warm skin tones'" },
    halation: { thresholdStops: 2.5, radiusMm: 0.18, strength: 0.55, weights: [1, 0.22, 0], basis: "tuned", note: "FAQ: sem camada anti-halo; 'signature red halation glow… in the overexposed areas'; página: 'Halation can occur at in-focus, overexposed highlights'. Raio e limiar sem medição" },
    facts: [
      ["ISO", "EI 400 luz do dia; 200–800 sem push", "CS400D", "alta"],
      ["Push", "até 3 stops (EI 400–1000 com push 1, 800–1600 push 2, 1000–2000 push 3)", "CS400D", "alta"],
      ["Processo", "C-41 (também ECN-2 completo, FAQ)", "CS400D, CSFAQ", "alta"],
      ["Remjet", "'never had a rem-jet layer'; revestimento antiestático que sobrevive ao processo", "CSFAQ, CS400D", "alta"],
      ["Halation", "brilho vermelho na camada sensível ao vermelho, nas altas luzes superexpostas e em foco", "CSFAQ, CS400D", "alta"],
      ["Base", "acetato", "CS400D", "alta"],
      ["Formatos", "135, 120 e 4×5", "CS400D", "alta"],
      ["Aparência", "'soft color palette with natural saturation and rich, warm skin tones'", "CS400D", "média (texto de marketing)"],
      ["Origem da emulsão", "a CineStill não confirma estoque de origem ('not simply repackaged motion picture film')", "CSFAQ", "alta"],
      ["Dados técnicos", "nenhuma curva, MTF ou RMS publicada", "CS400D, CSFAQ", "alta"],
    ],
  },
]

// ── scan profiles (development and digitisation, kept apart from the film) ──
export const scans = [
  { id: "lab", name: "Laboratório (inversão neutra)", contrast: 1.12, lo: 0.018, hi: 0.975, saturation: 1.0, sharpen: 0.35, basis: "tuned",
    note: "inversão com o cinza neutro e níveis por canal, como um scanner de minilab em automático. Os perfis de Frontier e Noritsu não são publicados: nenhum é imitado" },
  { id: "flat", name: "Scan plano (para editar)", contrast: 0.82, lo: 0.05, hi: 0.94, saturation: 0.92, sharpen: 0.1, basis: "tuned",
    note: "pouco contraste e pouca nitidez, com mais detalhe nas pontas" },
]

// ── metering patterns (fractions of the frame width) ────────────────────────
export const metering = {
  "average-20": { name: "Média (20°)", kind: "circle", note: "Olympus 35 SP: 'Angle of acceptance of average reading: 20°'" },
  "spot-6": { name: "Spot (6°)", kind: "circle", note: "Olympus 35 SP: 'Angle of spot reading: 6°'" },
  evaluative: { name: "Avaliativa (21 zonas)", kind: "average", note: "o algoritmo da Canon não é público: tratada como média da cena inteira" },
  partial: { name: "Parcial (8,5%)", kind: "area", fraction: 0.085 },
  spot: { name: "Spot central (2,4%)", kind: "area", fraction: 0.024 },
  "center-weighted": { name: "Média ponderada ao centro", kind: "gauss" },
}

// ── bodies ───────────────────────────────────────────────────────────────────
export const bodies = [
  {
    id: "eos-1v", name: "Canon EOS-1V", short: "EOS-1V", decade: "2000s", technology: "SLR 35 mm, autofoco, obturador de plano focal", format: "135", frames: ["135"], mount: "EF",
    iso: [6, 6400], shutterRangeS: [1 / 8000, 30], xSyncS: 1 / 250,
    program: { basis: "approximation", note: "Program AE (deslocável) na ficha; a linha de programa não é publicada. O app usa uma reta de (abertura máxima, 1/focal s) a (f/22, 1/8000 s); abaixo dela abre o tempo até 30 s" },
    metering: ["evaluative", "partial", "spot", "center-weighted"], defaultMetering: "evaluative",
    flash: { type: "hotshoe-external", basis: "fact", note: "sem flash embutido; E-TTL/A-TTL/TTL na sapata" },
    defaultLens: "ef-50-14",
    facts: [
      ["Lançamento", "março de 2000, ¥270.000", "C1V", "alta"],
      ["Obturador", "plano focal vertical, 30 s a 1/8000 s em 1/3, X 1/250 s", "C1V", "alta"],
      ["Medição", "TTL abertura máxima, fotocélula de silício de 21 zonas: avaliativa, parcial (~8,5%), spot central (~2,4%), spot no ponto AF, multi-spot, ponderada ao centro", "C1V", "alta"],
      ["Faixa de medição", "EV 0–20 (ISO 100, 50 mm f/1.4)", "C1V", "alta"],
      ["Modos", "Programa (deslocável), Tv, Av, DEP, flash E-TTL/A-TTL/TTL, Manual, Bulb", "C1V", "alta"],
      ["ISO", "6–6400 (DX 25–5000)", "C1V", "alta"],
      ["Compensação", "±3 stops em 1/3; AEB ±3", "C1V", "alta"],
      ["AF", "TTL-AREA-SIR, 45 pontos, EV 0–18", "C1V", "alta"],
      ["Avanço", "motor; 10 qps com PB-E2", "C1V", "alta"],
      ["Montagem", "Canon EF: a lente não faz parte do corpo", "C1V", "alta"],
    ],
  },
  {
    id: "olympus-35sp", name: "Olympus 35 SP", short: "35 SP", decade: "1970s", technology: "Telêmetro 35 mm, lente fixa, programa EE", format: "135", frames: ["135"], mount: null, fixedLens: "zuiko-42-17",
    iso: [25, 800], shutterRangeS: [1 / 250, 1 / 15],
    program: { line: [[1.7, 1 / 15], [22, 1 / 250]], basis: "fact", note: "Auto: EV 5,5–17 (ASA 100), 1/15–1/250 s, f/1.7–f/22 acoplados; fora dessa faixa a foto sai sub ou superexposta (o app não simula o modo manual nem a trava do obturador)" },
    metering: ["average-20", "spot-6"], defaultMetering: "average-20",
    flash: { type: "hotshoe-external", basis: "fact", note: "sapata com contato, flashmatic GN 10–80 m" },
    facts: [
      ["Formato", "24 × 36 mm", "O35", "alta"],
      ["Lente", "G. Zuiko f/1.7 42 mm, 7 elementos em 5 grupos", "O35", "alta"],
      ["Obturador", "Seiko programado EE, mecanismo flash-manual", "O35", "alta"],
      ["Automático", "EV 5,5–17 (ASA 100), 1/15–1/250 s, f/1.7–f/22, com trava do obturador fora da faixa", "O35", "alta"],
      ["Manual", "EV 3–17; B, 1–1/500 s; f/1.7–16", "O35", "alta"],
      ["Medição", "CdS no corpo, dupla: média (20°) e spot (6°)", "O35", "alta"],
      ["Foco", "telêmetro; 0,85 m ao infinito", "O35", "alta"],
      ["ISO", "ASA 25–800", "O35", "alta"],
      ["Flash", "GN 10–80 (m), flashmatic, sincronismo X", "O35", "alta"],
      ["Bateria", "PX625 1,3 V (mercúrio)", "O35", "alta"],
    ],
  },
  {
    id: "generic-120", name: "Médio formato 120 (corpo não especificado)", short: "120", decade: "—", technology: "Filme 120; corpo e lente a definir", format: "120", frames: ["120-645", "120-66", "120-67", "120-69"], defaultFrame: "120-67", mount: null, fixedLens: "unspecified",
    iso: [6, 6400], shutterRangeS: [1 / 500, 1],
    program: { line: [[2.8, 1 / 30], [22, 1 / 500]], basis: "approximation", note: "corpo não definido: exposição tratada como correta dentro de uma faixa típica de folha (1/500–1 s, f/2.8–f/22)" },
    metering: ["center-weighted"], defaultMetering: "center-weighted",
    flash: { type: "none", basis: "fact", note: "corpo não definido" },
    facts: [["Corpo", "não especificado no briefing: nenhuma câmera nem lente é atribuída", "—", "—"]],
  },
  {
    id: "generic-135", name: "35 mm genérico (corpo não especificado)", short: "35 mm", decade: "—", technology: "Filme 135; corpo e lente a definir", format: "135", frames: ["135"], mount: null, fixedLens: "unspecified",
    iso: [6, 6400], shutterRangeS: [1 / 1000, 1],
    program: { line: [[2.8, 1 / 30], [22, 1 / 1000]], basis: "approximation", note: "corpo não definido" },
    metering: ["center-weighted"], defaultMetering: "center-weighted",
    flash: { type: "none", basis: "fact" },
    facts: [["Corpo", "não especificado: só a emulsão é simulada, sem óptica", "—", "—"]],
  },
  // the old 35 mm profiles that take any 135 film: their body and lens come
  // from their own profile (cameras.mjs)
  { id: "legacy:contax-t2", legacy: "contax-t2", name: "Contax T2", short: "Contax T2", format: "135", frames: ["135"], iso: [25, 5000], isoBasis: "fact: DX 25–5000 (C1 em cameras.mjs)" },
  { id: "legacy:lomo-lc-a", legacy: "lomo-lc-a", name: "LOMO LC-A", short: "LC-A", format: "135", frames: ["135"], iso: [25, 400], isoBasis: "fact: ISO 25–400 (L1 em cameras.mjs)" },
]

// ── configurations shown in the camera list ─────────────────────────────────
export const configs = [
  { id: "mf120-portra400", n: 11, name: "120 Médio formato — Portra 400", short: "120 · Portra 400", body: "generic-120", frame: "120-67", emulsion: "portra400", choose: ["frame", "emulsion"] },
  { id: "mf120-gold200", n: 12, name: "120 Médio formato — Gold 200", short: "120 · Gold 200", body: "generic-120", frame: "120-66", emulsion: "gold200", choose: ["frame", "emulsion"] },
  { id: "eos1v-portra800", n: 13, name: "Canon EOS-1V — Portra 800", short: "EOS-1V · Portra 800", body: "eos-1v", lens: "ef-50-14", emulsion: "portra800", choose: ["lens", "emulsion", "metering"] },
  { id: "om35sp-cinestill400d", n: 14, name: "Olympus 35 SP — CineStill 400D", short: "35 SP · 400D", body: "olympus-35sp", emulsion: "cinestill400d", choose: ["emulsion", "metering"] },
  { id: "om35sp-superia400", n: 15, name: "Olympus 35 SP — Superia X-TRA 400", short: "35 SP · Superia", body: "olympus-35sp", emulsion: "superia400", choose: ["emulsion", "metering"] },
  { id: "generic135-superia400", n: 16, name: "35 mm — Superia X-TRA 400", short: "35 mm · Superia", body: "generic-135", emulsion: "superia400", choose: ["emulsion", "body"] },
]
