# Vintage Camera

App de câmera para celular (Flutter) que fotografa e filma como dez câmeras históricas, de uma Kodak Brownie dos anos 1950 a uma compacta digital CCD dos anos 2000. Ele também reprocessa fotos que já estão no aparelho com cada uma delas.

A ideia não é aplicar filtros com o nome de uma câmera. Cada câmera tem um perfil com as especificações que ela tinha de fato: formato, lente, obturador, abertura, filme ou sensor, flash. O motor decide a imagem a partir disso. Uma câmera de exposição fixa erra a luz como a original errava, e uma digital sobe o ISO e ganha ruído como a original ganhava.

**No navegador:** https://bragahauser-byte.github.io/vintage-camera/ (o site é a própria câmera; o endereço antigo `/camera/` redireciona para ele)

A versão web já é uma câmera de verdade:
- abre a câmera do celular ou do computador (com permissão);
- mostra no visor, ao vivo, o perfil da câmera escolhida (WebGL2);
- revela cada foto com o motor completo, compilado de Dart para JavaScript, num Web Worker;
- grava vídeo Video8 com a Handycam e extrai quadros;
- importa fotos para revelar com qualquer câmera;
- guarda tudo numa galeria local do navegador;
- monta pôsteres suíços com as fotos, no **Poster Studio**, e exporta para Story e Feed do Instagram.

O site é só a câmera: a entrada com Abrir a câmera, Revelar uma foto existente e Galeria, em modo escuro. O app Flutter para celular continua em desenvolvimento.

## Estado atual

| Parte | Estado |
|---|---|
| Pesquisa técnica das dez câmeras (fichas com fonte, data de acesso e nível de confiança) | feita |
| Perfis de parâmetros (JSON gerado de uma fonte única) | feitos |
| Motor de processamento de imagem (Dart puro, roda em isolate) | implementado e testado |
| Folha de contato das dez câmeras em sete cenas de teste | gerada e inspecionada |
| **Câmera web**: visor com preview ao vivo das dez câmeras, captura, Video8, importação, galeria | **publicada** (`site/`) |
| **Poster Studio**: grade modular, 27 composições para 1 a 7 fotos, borda de foto revelada, tipografia, exportação e projetos salvos | **publicado** (`site/poster*.js`), ver [`docs/poster-studio.md`](docs/poster-studio.md) |
| Site editorial (GitHub Pages): coleção, fichas, galeria comparativa | publicado |
| App Flutter: interface (visor, grade, foco, zoom, painéis, seleção de câmera) | **não implementada**: `lib/main.dart` ainda é o app inicial do Flutter |
| App Flutter: captura, preview por shader, importação, galeria, Video8 | **não implementados** (a versão web já faz isso no navegador) |
| Execução em emulador ou aparelho | SDK Android 36 instalado; o aparelho virtual ainda não foi criado |

Ou seja: o núcleo (pesquisa, perfis e motor) e a câmera web existem. O app nativo para celular ainda vai ser construído.

## As dez câmeras

| # | Câmera | Época | Tecnologia | Exposição | Flash |
|---|---|---|---|---|---|
| 1 | Kodak Brownie Hawkeye Flash Model | anos 1950 | filme 620 em rolo, lente menisco, quadro 6×6 | fixa | lâmpada externa |
| 2 | Kodak Instamatic 104 | anos 1960 | cartucho 126, quadrado | fixa | flashcube (4 disparos) |
| 3 | Polaroid SX-70 | anos 1970 | instantânea integral, reflex dobrável | automática | sem flash embutido |
| 4 | LOMO LC-A (original) | anos 1980 | filme 35 mm | automática | sapata externa |
| 5 | Sony Handycam CCD-TR55 | anos 1980 | Video8, filmadora analógica | automática (vídeo) | sem flash |
| 6 | Kodak FunSaver | fim dos anos 1980 | descartável, colorido 35 mm ISO 800 | fixa | embutido |
| 7 | Contax T2 | anos 1990 | compacta premium 35 mm | automática | embutido |
| 8 | Olympus μ[mju:]-II / Stylus Epic | anos 1990 | compacta automática 35 mm | automática | embutido |
| 9 | Canon PowerShot SD1000 / Digital IXUS 70 | anos 2000 | compacta digital, CCD 1/2,5" | programa com ISO automático | embutido |
| 10 | Fujifilm FinePix F30 | anos 2000 | compacta digital, Super CCD HR 1/1,7" | programa com ISO automático | embutido |

### Catálogo modular: câmeras e filmes (11 a 16)

| # | Configuração | O que pode ser trocado |
|---|---|---|
| 11 | 120 Médio formato — Portra 400 | quadro (6×4,5, 6×6, 6×7, 6×9) e filme 120 |
| 12 | 120 Médio formato — Gold 200 | quadro e filme 120 |
| 13 | Canon EOS-1V — Portra 800 | lente EF (fica registrada em cada foto) e filme 135 |
| 14 | Olympus 35 SP — CineStill 400D | filme 135 (halation só em altas luzes) |
| 15 | Olympus 35 SP — Superia X-TRA 400 | filme 135 |
| 16 | 35 mm — Superia X-TRA 400 | corpo 135 e filme 135 |

Essas configurações passam por um caminho de negativo colorido no motor (`lib/engine/film.dart`), separado em etapas:

1. sensibilidade espectral;
2. halation;
3. nitidez por camada (MTF);
4. curvas características;
5. grão em densidade;
6. laboratório e digitalização.

Os dados de cada etapa vêm das fichas técnicas da Kodak e da Fujifilm. O que é medido, derivado ou ajustado está em [`docs/camera-research/README.md`](docs/camera-research/README.md#catálogo-modular-configurações-11-a-16) e [`known-limitations.md`](docs/camera-research/known-limitations.md#catálogo-modular-e-emulsões).

Há uma ficha por câmera em [`docs/camera-research/`](docs/camera-research/) e um JSON de parâmetros em [`docs/camera-research/parameters/`](docs/camera-research/parameters/). Cada valor tem um campo `basis`, que vale `fact`, `derived`, `approximation` ou `tuned`.

![A mesma carta de teste nas dez câmeras](docs/images/carta-10-cameras.jpg)

*Carta sintética (cinzas, cores, tons de pele, linhas finas e degradê) desenhada pelo próprio script de amostras e processada nas dez câmeras. Abaixo de cada câmera aparecem o ISO, o tempo, a abertura e o erro de exposição que o motor simulou.*

## Arquitetura

- **Flutter** (Dart), com Android como alvo de desenvolvimento. iOS compila só num Mac. A decisão e as alternativas descartadas estão em [`docs/architecture/decision-record.md`](docs/architecture/decision-record.md).
- **`lib/engine/profile.dart`** lê o perfil de cada câmera: tom, cor, lente, grão, sensor, vídeo, exposição e flash.
- **`lib/engine/exposure.dart`** calcula, a partir da luz da cena (EV100 lido do EXIF da captura), como aquela câmera teria exposto:
  - câmeras fixas acertam um EV só e erram os outros;
  - as automáticas seguem a cena até o limite do obturador e do diafragma;
  - a SX-70 mede para ISO 100 com filme ISO 160;
  - as digitais sobem o ISO antes de faltar luz;
  - o negativo tolera mais a superexposição que a subexposição (latitude).
- **`lib/engine/pipeline.dart`** monta a imagem, em luz linear quando é física e em valores de exibição quando é a cópia:
  - recorte para o formato e resolução da época;
  - exposição;
  - cobertura do flash;
  - distorção e aberração cromática;
  - bordas macias e vinheta;
  - ruído de CCD com redução de ruído;
  - curva de tom e cor;
  - grão do filme no tamanho do negativo;
  - nitidez;
  - banda de luma e croma do Video8 em YIQ;
  - moldura e matriz de revelação da SX-70.
- **`tool/research/cameras.mjs`** é a fonte única dos perfis. `node tool/research/build.mjs` gera os JSONs e as fichas a partir dela.
- **`tool/render_samples.dart`** processa as cenas de teste nas dez câmeras e grava um log da exposição simulada de cada uma.

## Testes

```
flutter test     # 62 testes
dart analyze     # sem problemas
node --test "test/site/*.test.mjs"   # regras do Poster Studio
```

- `test/profiles_test.dart` confere os parâmetros de cada perfil.
- `test/scene_exif_test.dart` lê a luz da cena (tempo, abertura, ISO, flash) do EXIF de um JPEG.
- `test/engine_test.dart` passa uma cena sintética pelo motor e confere que:
  - cada perfil gera uma imagem diferente;
  - a mesma semente gera a mesma imagem;
  - a exposição acompanha o EV da cena;
  - o grão tem o tamanho de um grão, não de uma mancha;
  - as digitais fecham o diafragma no sol forte;
  - a Handycam nunca usa tempo maior que 1/60 s;
  - o tremido segue a regra de 1/distância focal e não aparece com flash;
  - o negativo muito subexposto sai turvo, não preto.

Os testes verificam comportamento, não fidelidade. Fidelidade só se prova comparando com fotos feitas nas câmeras reais, e isso ainda não foi feito (ver limitações).

## Como executar

Requisitos: Flutter 3.50 ou mais novo, e Node.js para regenerar os perfis.

```
flutter pub get
flutter test
node tool/research/build.mjs                                  # regenera os JSONs a partir da fonte
dart run tool/render_samples.dart <pasta-com-fotos> <saída>   # processa cenas de teste nas dez câmeras
```

O script de amostras espera os arquivos `s1.jpg` a `s4.jpg` na pasta de entrada. O EV de cada cena é definido no próprio script, e a carta é gerada por ele. As fotos de teste usadas no desenvolvimento estão em domínio público, mas **não** fazem parte do repositório.

`flutter run` hoje abre só o app inicial do Flutter, porque a interface ainda não existe.

## Limitações conhecidas

A lista completa está em [`docs/camera-research/known-limitations.md`](docs/camera-research/known-limitations.md). As principais:

- **Calibração a olho:** curvas de tom, cor, vinheta e grão foram ajustadas visualmente (`tuned`). Nada foi medido contra fotos das câmeras reais.
- **Sem RAW:** o plugin `camera` não expõe RAW, então o motor parte do JPEG do celular.
- **Flash sem distância:** a queda de luz com a distância não é simulada, porque a foto não traz a distância de cada ponto. O tremido de mão em tempos longos é simulado por uma regra prática (1/distância focal), não por medição; o movimento do assunto não é simulado.
- **Handycam:** o padrão regional do CCD-TR55 (NTSC ou PAL) não foi confirmado. O app usa NTSC.
- **Fotos sem EXIF:** quando a foto importada não tem EXIF, o app a considera bem exposta e avisa.

## Roadmap

1. Emulador Android 36 e um app mínimo rodando.
2. Interface a partir das referências:
   - visor com grade 3×3 e cruz de foco;
   - retângulo de foco por toque e indicadores no topo;
   - zoom, obturador, alternância Foto/Vídeo e câmera frontal/traseira;
   - painéis de ajustes e de vídeo;
   - timer, flash, exposição e proporção.
3. Coleção das dez câmeras: imagem, ano, tecnologia, descrição e especificações de cada uma.
4. Captura real com preview ao vivo filtrado (shader na GPU), mais zoom, foco por toque, exposição e flash.
5. Importação de fotos, mantendo o original, e reprocessamento em qualquer câmera.
6. Galeria por câmera e data, com original × processada, antes/depois, metadados e histórico.
7. Vídeo: Video8 da Handycam e revelação animada da SX-70.
8. Validação A/B com fotos de câmeras reais (ΔE2000 na carta de cor), para trocar valores `tuned` por medidos.

## Versão Web

- **Código:**
  - `site/`: a câmera (`index.html`, `camera.css`); `site/camera/` só redireciona o endereço antigo.
    - `home.js`: a tela inicial, com o fundo em WebGL (faixas lentas de luz de filme), o relógio local e a navegação. Respeita "reduzir movimento" e pausa quando a aba fica oculta.
    - `compose.js`: junta corpo, lente, quadro, filme e digitalização no perfil que o motor lê. É usado também pelo build.
    - navegação: cada tela tem um endereço (`#camera`, `#revelar`, `#galeria`, `#foto/<id>`, `#poster`, `#poster/<id>`). O botão voltar do navegador, os botões de voltar e o Esc fazem a mesma coisa. Ao sair da câmera, todas as trilhas de vídeo e áudio são encerradas.
    - ícones: `site/favicon.ico` (16, 32, 48), `site/icons/` (PNG 16 a 512) e `manifest.webmanifest`, gerados a partir do emoji 📸 em `site/icons/original/` (o 180, o 192 e o 512 foram ampliados do original de 160 px).
    - `look.js`: o preview ao vivo, com a pipeline do motor portada para WebGL2 em duas passadas.
    - `camera.js`: getUserMedia, os controles, a captura, o Video8 com MediaRecorder, a galeria e o editor.
    - `store.js`: a galeria, em IndexedDB.
    - `poster*.js`: o Poster Studio, carregado só quando é aberto. Grade, persistência, exportação, limites do compartilhamento nativo e licenças das fontes estão em [`docs/poster-studio.md`](docs/poster-studio.md).
- **O que depende do aparelho:**
  - zoom óptico, foco por toque, compensação de exposição e lanterna só funcionam quando o navegador os informa em `getCapabilities()`; sem isso, a interface diz que o recurso não está disponível, e o zoom passa a ser digital;
  - o navegador não informa a luz da cena: ela é escolhida no visor ("Auto" trata a foto como bem exposta);
  - fotos importadas usam o EXIF.
- **Build:** `node tool/site/build.mjs` monta `dist/site` com:
  - os perfis;
  - um `cameras.json`, gerado a partir das tabelas de especificação das fichas de pesquisa, de modo que a página não afirma nada que a pesquisa não sustente;
- **Motor no navegador:** `dart compile js -O2 -o dist/site/engine.js tool/web_engine/main.dart` (cerca de 590 KB). `site/worker.js` roda o motor fora da linha principal: `vcRender` revela, `vcScene` lê a luz do EXIF e `vcExpose` dá a exposição para o preview.
- **Design system:** `site/tokens.css` é a fonte única de cores (System Colors e System Grays da Apple, nas quatro variantes), tipo, espaçamento e grid; `site/glass.js` monta o botão Liquid Glass. Tudo é claro, menos a tela de captura. Detalhes em `docs/design-system.md`.
- **Tipografia:** a fonte do sistema (SF Pro em aparelhos Apple), peso Regular (400) nos controles. A interface não publica nenhum arquivo de fonte. O Poster Studio serve cinco famílias livres para os pôsteres, e nenhuma comercial.
- **Publicação:** o workflow `.github/workflows/deploy-pages.yml` publica no GitHub Pages a cada mudança relevante na `main`. Só o artefato de `dist/site` é publicado.
- **Fotos das cenas 01 a 06:** Carol M. Highsmith, Biblioteca do Congresso dos EUA, em **domínio público**, via Wikimedia Commons (LCCN 2013630348, 2011633904, 2011634607, 2011631571). Estão em `site/samples/`, fora do que é publicado, e **não** fazem parte do app.
- **Cena 07:** a carta é desenhada pelo script de amostras.

## Licença

Ainda não há licença definida. Sem uma licença, os direitos ficam com o autor.
