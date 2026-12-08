# Pesquisa técnica: câmeras, lentes e filmes

As dez câmeras originais têm perfis fechados (fichas `01` a `10`). Desde 08/12/2026 há também um **catálogo modular** (corpo, lente, quadro, emulsão, digitalização), com as configurações `11` a `16`; ver [Catálogo modular](#catálogo-modular-configurações-11-a-16).

Cada câmera tem uma ficha (`01-…` a `10-…`) com:

- a especificação, fato por fato;
- a fonte, a URL e a data de acesso;
- a evidência (trecho citado);
- o nível de confiança.

Os parâmetros que o app usa ficam em [`parameters/`](parameters/), um JSON por câmera. Cada número leva um campo `basis` que diz de onde ele vem. As limitações estão em [`known-limitations.md`](known-limitations.md).

## Método

1. **Fonte primária primeiro:** manual do fabricante, página do fabricante ou registro de museu.
2. **Depois:** reviews da época e páginas técnicas de referência (Camerapedia, Wikipedia, sites de colecionadores).
3. **Varejo e fóruns:** só para confirmar, nunca como única fonte de um número.
4. **Fontes que divergem:** registramos a divergência e não escolhemos o número mais conveniente. Quando é preciso um valor para o código, ele aparece como `approximation` no JSON, com a faixa encontrada.
5. **Confiança:**
   - **alta:** fonte primária, ou duas fontes independentes que concordam.
   - **média:** uma fonte secundária confiável.
   - **baixa:** varejo ou fórum, ou fontes que divergem.
6. **Aparência das imagens** (grão, cor, contraste): só entra como característica comprovada quando há uma descrição publicada. Todo ajuste visual que não vem de uma medição está marcado `tuned` (calibrado a olho) e listado em `known-limitations.md`.

### Fontes que não puderam ser lidas (07/12/2026)

As fontes indicadas no briefing foram tentadas primeiro. Estas não abriram pela ferramenta de leitura automática, e o conteúdo delas **não** foi usado:

| Fonte | Motivo |
|---|---|
| sony.com (três páginas do CCD-TR55) | domínio bloqueado para o leitor automático |
| support.polaroid.com (duas páginas do SX-70) | HTTP 403 |
| lomography.com (artigo da família LC-A) | HTTP 403 |
| olycojp.olympus-global.com (release do μ-II) | domínio não resolve (DNS) |
| rangefinder.ru (manual do μ-II) | HTTP 403 |
| collection.sciencemuseumgroup.org.uk (Instamatic 104) | HTTP 429, limite de acessos |
| kodak.photosys.com (FunSaver) | HTTP 429, limite de acessos |
| PDFs do SX-70 (cameracollector.net) e do Contax T2 (phsc.ca) | arquivos acima de 10 MB |
| manual da Brownie (cameramanuals.org) | PDF digitalizado, sem camada de texto |

Para essas câmeras usamos fontes secundárias achadas por busca, listadas em cada ficha. **Pendência:** ler esses manuais à mão e atualizar as fichas.

## Bibliografia (acessada em 07/12/2026)

| # | Fonte | Usada em |
|---|---|---|
| B1 | https://www.brownie-camera.com/27.shtml | Brownie |
| B2 | https://camerapedia.fandom.com/wiki/Kodak_Brownie_Hawkeye (via busca) | Brownie |
| B3 | https://mattsclassiccameras.com/tlr-box/kodak-brownie-hawkeye-flash-model/ (via busca) | Brownie |
| B4 | https://emulsive.org/reviews/camera-reviews/camera-review-kodak-brownie-hawkeye-flash-model-by-kikie-wilkins (via busca) | Brownie |
| I1 | https://camerapedia.fandom.com/wiki/Kodak_Instamatic_104 (via busca) | Instamatic |
| I2 | https://collection.ingenium.ca/item/2001.0021.001 (via busca) | Instamatic |
| I3 | https://collection.sciencemuseumgroup.org.uk/objects/co8205232/instamatic-104-camera (só o trecho no resultado de busca) | Instamatic |
| S1 | https://wikipedia.com/wiki/SX-70 (via busca) | SX-70 |
| S2 | https://www.bhphotovideo.com/c/product/1358118-REG (via busca) | SX-70 |
| S3 | https://kamerastore.com/en-au/products/polaroid-sx-70-land-camera-t149129 (via busca) | SX-70 |
| S4 | https://support.polaroid.com/hc/articles/115012563968 (trecho no resultado de busca) | SX-70 |
| L1 | https://en.wikipedia.org/wiki/Lomo_LC-A (via busca) | LC-A |
| L2 | https://kosmofoto.com/2021/11/lomo-lc-a-review-camera-film-photography/ (via busca) | LC-A |
| L3 | https://www.lomography.com/about/faq/1370-what-are-the-differences-between-the-different-lomo-lc-a-models (via busca) | LC-A |
| H1 | https://www.shmj.or.jp/english/appproducts/app80s.html (via busca) | CCD-TR55 |
| H2 | https://obsoletesony.substack.com/p/the-rise-of-video8 (via busca) | CCD-TR55 |
| H3 | https://en.wikipedia.org/wiki/Hi8 ("8 mm video format") (via busca) | Video8 |
| H4 | https://github.com/oyvindln/vhs-decode/wiki/Tape-Format-Support-List (via busca) | Video8 |
| F1 | https://www.australianphotography.com/gear/review-kodak-funsaver (lido inteiro) | FunSaver |
| C1 | https://www.iconpublications.com/photon/contax/compacts.html (lido inteiro) | Contax T2 |
| O1 | https://en.wikipedia.org/wiki/Olympus_Stylus_Epic (via busca) | μ-II |
| O2 | https://35mm-compact.blogspot.com/2011/03/olympus-mju-ii.html (via busca) | μ-II |
| D1 | https://global.canon/en/c-museum/product/dcc539.html (lido inteiro) | SD1000 |
| D2 | https://www.photographyblog.com/pages/reviews/reviews_canon_digital_ixus_70_5.php (lido inteiro) | SD1000 |
| D3 | https://www.photographyblog.com/pages/reviews/reviews_canon_digital_ixus_70_2.php (lido inteiro) | SD1000 |
| J1 | https://www.imaging-resource.com/cameras/fujifilm-f30-review/ (lido inteiro) | F30 |
| J2 | https://www.photographyblog.com/pages/reviews/reviews_fujifilm_finepix_f30_3.php (lido inteiro) | F30 |

"Via busca" quer dizer que o dado veio do trecho que o buscador mostrou da página, e não da página lida inteira. Por isso a confiança dele nunca passa de **média**.

## Direitos autorais

Nenhuma foto de amostra de terceiros entra no app nem no repositório. As amostras citadas nas reviews servem só como referência de estudo. As imagens de teste do app são cenas sintéticas geradas pelo próprio código (`test/fixtures/`).

## Catálogo modular (configurações 11 a 16)

Fonte única: [`tool/research/catalog.mjs`](../../tool/research/catalog.mjs) (corpos, lentes, quadros, emulsões, digitalizações, fontes) e [`tool/research/film-data/film-data.json`](../../tool/research/film-data/film-data.json) (curvas digitalizadas). A composição de um perfil a partir das peças é [`site/compose.js`](../../site/compose.js), usada pelo site e pelo build. `node tool/research/build.mjs` gera:

- as fichas `11-…` a `16-…` e `parameters/<config>.json` (perfil padrão de cada configuração);
- `parameters/catalog.json` (o que o site carrega);
- [`films/`](films/) (uma ficha por emulsão), [`bodies/`](bodies/) (uma por corpo) e [`compatibilidade.md`](compatibilidade.md).

| # | Configuração | Corpo | Lente | Filme |
|---|---|---|---|---|
| 11 | 120 Médio formato — Portra 400 | corpo 120 não especificado | nenhuma inventada | Portra 400 (quadros 6×4,5 / 6×6 / 6×7 / 6×9) |
| 12 | 120 Médio formato — Gold 200 | corpo 120 não especificado | nenhuma inventada | Gold 200 em 120 |
| 13 | Canon EOS-1V — Portra 800 | EOS-1V (EF) | escolhida: EF 50 f/1.4, 50 f/1.8 II, 35 f/2, 85 f/1.8, 24-70 f/2.8L | Portra 800 |
| 14 | Olympus 35 SP — CineStill 400D | 35 SP | G.Zuiko 42 f/1.7 (fixa) | CineStill 400D |
| 15 | Olympus 35 SP — Superia X-TRA 400 | 35 SP | G.Zuiko 42 f/1.7 (fixa) | Superia X-TRA 400 |
| 16 | 35 mm — Superia X-TRA 400 | 35 mm genérico (ou outro corpo 135) | nenhuma inventada | Superia X-TRA 400 |

O Superia X-TRA 400 (e os demais filmes 135 do catálogo) também entram na Contax T2 e na LOMO LC-A, que aceitam a faixa de ISO (regras em [`compatibilidade.md`](compatibilidade.md)).

### Como os dados foram extraídos

- **Kodak E-4050, E-4040, E-7022:** os gráficos dos PDFs são vetoriais. Os caminhos foram lidos direto dos streams do PDF ([`pdfstreams2.py`](../../tool/research/film-data/pdfstreams2.py), [`paths.py`](../../tool/research/film-data/paths.py)) e convertidos para as unidades dos eixos pelas marcas de escala ([`filmdata.py`](../../tool/research/film-data/filmdata.py)). Erro de leitura estimado: menor que 0,01 em densidade e 0,02 em log H.
- **Fujifilm AF3-0217E:** o PDF tem permissões restritas (criptografia AES). Ela não foi contornada. As curvas foram traçadas da página renderizada pelo leitor de PDF do navegador, pixel a pixel; a sensibilidade espectral e a MTF foram lidas a olho dos gráficos. Confiança média.
- **CineStill 400D:** o fabricante não publica curvas, MTF nem granulação. O app usa as do Portra 400 como **substituto declarado** (`basis: substitute`), e só a halation, a latitude, o calor e a saturação vêm das descrições da CineStill.
- **Lentes EF:** construção e foco do Canon Camera Museum; distorção, vinheta e AC lateral das resenhas full frame do photozone.de (Klaus Schroiff, 2009–2010, corpo 5D Mark II). Onde a resenha só descreve em palavras, o valor é `approximation`.
- **Corpos:** EOS-1V pela ficha do Canon Camera Museum; Olympus 35 SP pelo manual digitalizado (cameramanuals.org).

### Calibração A/B

Ainda **não** foi feita nenhuma comparação com fotos reais destes filmes. O método previsto:

1. a mesma cena (carta de cor ColorChecker, rampa de cinza, pele, céu, alta luz pontual), fotografada em filme real com fotômetro e digitalizada sem correções automáticas, e com o celular no mesmo enquadramento e EV;
2. métricas por par: histograma por canal, ΔE2000 nos 24 patches, curva de tons da rampa de cinza, RMS do grão numa área uniforme a 1:1, deslocamento de branco;
3. só entram fotos com licença que permita uso (CC-BY, CC0, domínio público ou fotos próprias). As fotos **não** são copiadas para o repositório: o registro abaixo guarda URL, autor, licença e as métricas.

| Referência | Filme / câmera | Licença | Métricas | Situação |
|---|---|---|---|---|
| — | — | — | — | nenhuma referência registrada ainda |

O que é medido, derivado, ajustado ou impossível de reproduzir está em [`known-limitations.md`](known-limitations.md#catálogo-modular-e-emulsões).
