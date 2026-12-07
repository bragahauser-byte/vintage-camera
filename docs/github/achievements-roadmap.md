# Conquistas do GitHub: auditoria e plano

Auditoria de 07/12/2026, feita nas páginas públicas `github.com/<usuário>?tab=achievements` e na API pública de busca.

## Como as conquistas funcionam (fonte oficial)

Pela [documentação do GitHub](https://docs.github.com/en/account-and-profile/reference/profile-reference#earning-achievements):
- as conquistas são **concedidas automaticamente**;
- o GitHub **não publica os critérios** de propósito;
- o suporte **não concede nem ajusta** conquistas manualmente;
- o recurso está em *public preview* e pode mudar.

Os limiares de nível abaixo vêm de **observação da comunidade**, não de documentação oficial, e podem mudar sem aviso.

## Comparação

| Conquista | Referência (zehfernandes) | bragahauser-byte | Situação |
|---|---|---|---|
| Pull Shark | x4 | **x1** | tem; próximo nível em 16 PRs mesclados (15 com este PR) |
| Pair Extraordinaire | x4 | — | falta; depende de coautoria real |
| Quickdraw | x1 (nível único) | **x1** | completa |
| YOLO | x1 (nível único) | **x1** | completa |
| Public Sponsor | x1 (nível único) | — | falta; exige patrocínio pago via GitHub Sponsors |
| Arctic Code Vault Contributor | x1 | — | **indisponível**: histórica (snapshot do GitHub Archive Program de 02/02/2020); não pode mais ser obtida |
| Starstruck | x3 | — | falta; depende de estrelas de outras pessoas num repositório |

Hoje o perfil tem **3 de 7**. Dá para chegar a **6 de 7**, porque a Arctic Code Vault não volta.

## Níveis observados pela comunidade (não oficiais)

| Conquista | x1 | x2 (bronze) | x3 (prata) | x4 (ouro) | Hoje |
|---|---|---|---|---|---|
| Pull Shark: PRs mesclados | 2 | 16 | 128 | 1024 | 15 mesclados (com este PR) |
| Pair Extraordinaire: PRs mesclados com commit em coautoria | 1 | 10 | 24 | 48 | 0 |
| Starstruck: estrelas num único repositório | 16 | 128 | 512 | 4096 | 0 em todos |
| Quickdraw: fechar issue/PR até 5 min depois de aberta | único | — | — | — | tem |
| YOLO: mesclar PR sem revisão | único | — | — | — | tem |
| Public Sponsor: patrocinar alguém publicamente | único | — | — | — | — |

## Andamento (07/12/2026)

| Data | Repositório | PRs mesclados | Trabalho |
|---|---|---|---|
| até 06/12 | vários | 3 | anteriores |
| 07/12 | vintage-camera | #1–#8 | motor web, site de preview, GitHub Pages, EXIF de cena, tremido de mão |
| 07/12 | album-poster | #1–#3 | motor de marmorização, editor, direção de arte e sistema generativo |
| 07/12 | vintage-camera | este PR | atualização desta auditoria |

**Total: 15 mesclados. Falta 1 para o Pull Shark x2**, que deve vir da próxima unidade real de trabalho. O emblema costuma aparecer algum tempo depois da mesclagem.

## O que não fazer

Estas práticas violam os termos do GitHub ou o propósito das conquistas, e não serão usadas:
- PRs vazios ou artificiais só para contar;
- coautoria inventada (`Co-authored-by` de quem não escreveu o código);
- estrelas compradas, troca de estrelas ou contas secundárias;
- spam de issues;
- editar a página do perfil para simular insígnias.

## Plano legítimo

### Pull Shark x2: chegar a 16 PRs mesclados

Trabalho que **já está no roadmap** passa a ser feito em branch e PR, um PR por unidade real de trabalho:

| Projeto | PRs previstos (trabalho real) |
|---|---|
| vintage-camera | emulador e app mínimo · visor e grade · painéis e indicadores · coleção das dez câmeras · captura real · preview ao vivo (shader) · importação · galeria · Video8 · revelação SX-70 |
| album-poster | pesquisa visual (fase 1) · blueprint dado → forma · protótipo do gerador · exportação |
| meu-portfolio | próximas correções e melhorias do site |

São cerca de 15 PRs reais, o suficiente para o nível 2 nas próximas semanas de trabalho, sem criar nada artificial. Cada PR leva uma descrição do que muda e de como foi testado. Isso também melhora o histórico do projeto para quem o lê.

Contribuições externas reais também contam e valem mais para o portfólio. Por exemplo: correções de documentação ou bugs encontrados de verdade em dependências usadas (`image` do Dart, `camera` do Flutter, three.js), seguindo o guia de contribuição de cada projeto.

### Pair Extraordinaire: coautoria real

Exige um commit com `Co-authored-by:` de outra pessoa, num PR mesclado, quando essa pessoa **de fato** coescreveu a mudança. Caminhos reais:
- **album-poster:** a fase de pesquisa visual pode ser feita em dupla com outro designer ou dev. Se a pessoa escrever código ou documentação junto, o commit leva a coautoria, com o e-mail `noreply` do GitHub dela e com o consentimento dela.
- **Projetos de cliente** (por exemplo, sites feitos com outra pessoa): quando houver pareamento de verdade.
- **Contribuição externa** em que um mantenedor ajusta o PR junto: o GitHub registra a coautoria quando o mantenedor usa o recurso de sugestão.

Ação pendente: **você indicar com quem pareia de verdade.** Nada será registrado sem isso.

### Starstruck: 16 estrelas num repositório

As estrelas vêm de pessoas que acham o projeto útil ou interessante. O que aumenta essa chance:
1. **Escolher um candidato.** `vintage-camera` (tema raro, motor com pesquisa documentada) ou `dahlia` (arte generativa, visual).
2. **README com imagens reais** do resultado (a folha de contato da carta já está no README do vintage-camera) e, quando houver, um GIF do app.
3. **Demonstração acessível:** link para uma versão rodando, quando existir.
4. **Divulgar onde o público está:** case no Behance/portfólio (bragahouser.com.br), LinkedIn, Instagram de design, comunidades de Flutter e de fotografia analógica. Sempre com o link do repositório, nunca pedindo estrela em troca de algo.
5. **Topics** no repositório (`flutter`, `film-photography`, `image-processing`, `generative-art`…), para aparecer nas buscas do GitHub.

### Public Sponsor: patrocínio pago (aguarda sua decisão)

Patrocínio só com **sua autorização explícita de beneficiário e valor**. Sugestões coerentes com o seu trabalho, de mantenedores de bibliotecas que os seus projetos usam, conferidas em 07/12/2026:

| Beneficiário | Usado em | Menor nível listado |
|---|---|---|
| [mrdoob](https://github.com/sponsors/mrdoob) (three.js) | portfólio (objetos 3D) | US$ 5/mês |
| [brendan-duncan](https://github.com/sponsors/brendan-duncan) (`image` do Dart) | motor do vintage-camera | US$ 5/mês |
| [vitejs](https://github.com/sponsors/vitejs) (Vite) | portfólio | US$ 5/mês |

O patrocínio precisa ser **público** para contar. Um mês já basta para a conquista, e ele pode ser cancelado depois.

### Arctic Code Vault Contributor

Indisponível. Era concedida a quem contribuiu com repositórios incluídos no snapshot do GitHub Archive Program de 02/02/2020. A conta foi criada em 2026, então não é elegível, e nenhuma contribuição nova a concede.

## Próximos marcos

1. Publicar `vintage-camera` e `album-poster` (feito nesta etapa).
2. Adotar fluxo de PR no roadmap do vintage-camera: **Pull Shark x2** com 16 PRs.
3. Decidir o patrocínio: **Public Sponsor**.
4. Divulgar o vintage-camera quando o app rodar: **Starstruck x1** com 16 estrelas.
5. Pareamento real no album-poster ou num trabalho com outra pessoa: **Pair Extraordinaire x1**.
