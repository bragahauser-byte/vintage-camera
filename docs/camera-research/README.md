# Pesquisa técnica das dez câmeras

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
