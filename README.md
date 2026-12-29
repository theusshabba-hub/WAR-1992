# Assembleia Mundial — jogo textual (1992)

Site estático (HTML + CSS + JS puros) para publicar no **GitHub Pages**, usando o **Firebase Firestore** (gratuito) como banco de dados compartilhado entre os jogadores.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Página única |
| `style.css` | Visual (paleta da ONU) |
| `app.js` | Todo o jogo: login, países, turnos, ações, notícias, guerras, painel ADM |
| `dados-iniciais.js` | Dados dos países vindos da planilha War 1992 (ponto de partida da aba "Dados dos países") |
| `firebase-config.js` | Onde você cola as chaves do Firebase |

## Testar no computador (modo local)

Abra o `index.html` no navegador. Sem Firebase configurado o site funciona em **modo local**: tudo é salvo só naquele navegador. Serve para testar telas e fluxo, não para jogar com outras pessoas.

## Colocar no ar de verdade

### 1. Criar o banco (Firebase)
1. Acesse https://console.firebase.google.com e crie um projeto (pode desativar o Analytics).
2. No menu **Build → Firestore Database**, clique em **Criar banco de dados** (modo de produção, região mais próxima, ex.: `southamerica-east1`).
3. Aba **Regras**, cole e publique:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if true;
       }
     }
   }
   ```
4. **Configurações do projeto (engrenagem) → Seus apps → `</>` (Web)**: registre um app e copie o objeto `firebaseConfig`.
5. Cole esse objeto em `firebase-config.js`, trocando `window.FIREBASE_CONFIG = null;` por `window.FIREBASE_CONFIG = { ... };`.

### 2. Publicar no GitHub
1. Crie um repositório e envie os 4 arquivos para a raiz.
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
3. Em alguns minutos o site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Como funciona

- **ADM:** usuários `Mosca`, `Vini`, `Lucas`, `Mathlos` ou `Toko`, senha `1234`.
- **Player:** escolhe um país livre na lista, informa nome, e-mail e senha. O país passa a mostrar "Escolhido por (nome)". Depois só entra quem tiver aquele e-mail/nome + senha (login por e-mail **ou** nome do jogador).
- **Turnos:** 25 turnos (Turno 1 = 1992/1993 … Turno 25 = 2040/2041). O ADM define o turno atual; jogadores só enxergam até ele.
- **Ações:** 10 internas + 5 externas (título, texto até 2000 caracteres, orçamento). O rascunho é salvo automaticamente no navegador; ao enviar, o turno trava e aparece em "Ações enviadas" para todos.
- **Julgamento (ADM):** no painel, aba "Turnos enviados", o ADM escolhe o turno, abre um país e preenche, abaixo do orçamento de cada ação, o **Dado (1 a 12)** e o **Resultado** (até 300 caracteres), além das tabelas de estatística e de produção. Ao clicar em "Enviar julgamentos" o resultado é publicado e pode ser editado e reenviado depois. O rascunho do julgamento é salvo no navegador.
- **Resultado (player):** cada jogador só vê o seu, na aba Ações → Resultado (dados em `results/{turno}_{codigoDoPais}`).
- **Notícias / Guerras:** jogadores só leem. No painel do ADM, aba "Notícias e Guerras", cada notícia e cada guerra é uma entrada que pode ser adicionada, editada ou excluída.
- **Contas:** aba "Contas" do ADM lista os jogadores e permite excluir uma conta (o país volta a ficar disponível), com a opção de apagar também o histórico de ações e julgamentos do país.

## Dados dos países

- **Página pública:** na home há o botão **Tabela com dados**. Mostra só valores aproximados: PIB e população com 2 algarismos significativos (6.520.000.000.000 → "6,5 tri"), PIB per capita arredondado igual, **Tecnologia** e **Estabilidade** em faixas de 10 em 10 (45 → "40~50"; 100 → "90~100"). Burocracia, urbanização, orçamento e forças armadas não aparecem. Os cartões de país também mostram PIB e população aproximados.
- **Player:** no topo da tela do jogo há o quadro **Dados do (país)** com tudo do próprio país: PIB, população, per capita, urbanização, estabilidade, burocracia, tecnologia, orçamento, níveis, Exército, Marinha, Aeronáutica, Veículos e Arsenal Especial. Atualiza sozinho sempre que os ADM confirmam um envio.
- **ADM:** aba **Dados dos países**. Tabela editável com os 190 países. As colunas cinzas (PIB per capita, Orçamento) são calculadas pelas fórmulas e mudam na hora. Qualquer alteração fica **Pendente** (campo amarelo, e a coluna calculada mostra "publicado: …"). O que está publicado só muda ao clicar em **Confirmar envio da atualização** (todos os pendentes) ou em **Enviar** na linha do país. "Detalhes" abre Exército, Marinha, Aeronáutica, Veículos e Arsenal, com as manutenções calculadas. "Descartar alterações pendentes" volta ao último publicado.
- **Primeira vez:** os países da planilha já aparecem como "Novo (não publicado)". Clique em **Confirmar envio da atualização** uma vez para publicar tudo. 
- **Lista de países:** o site tem exatamente os 165 países da planilha (Iugoslávia, Tchecoslováquia e as ex-repúblicas soviéticas continuam separadas como estão na tabela). Croácia, Eslovênia, Bósnia, microestados etc. não aparecem; podem ser criados pelo ADM (abaixo).
- **Criar país (aba do ADM):** escolha o país de origem, quantos países novos nascem dele e se o de origem será excluído. Para cada novo: nome, bandeira (opcional), uma **porcentagem** dos recursos da origem (população, PIB, tropas, navios, aeronaves, veículos, armas, manutenções e capacidades de produção — **sempre arredondado para cima**; a origem perde exatamente o que foi repassado) e, na mão, tecnologia, níveis militar/aeronáutico/naval, estabilidade, burocracia e urbanização. Dá para usar uma porcentagem diferente por recurso. Uma prévia mostra o antes e o depois. Se o nome for o de um país que saiu da lista (ex.: Croácia), ele reaproveita o código e a bandeira dele. O país novo entra na lista de escolha e na aba Dados dos países, com valores **pendentes** até o "Confirmar envio da atualização". Países criados podem ser excluídos e países excluídos podem ser restaurados na mesma aba. Não dá para excluir um país que já tem jogador (exclua a conta antes, na aba Contas).
- **Anexar país (aba do ADM):** escolha o **Vencedor** e o **Anexado**. O Vencedor recebe uma porcentagem dos recursos do Anexado (mesmos recursos do "Criar país", arredondado para cima) e o Anexado perde o mesmo tanto. Dá para usar uma porcentagem por recurso, e há a opção de excluir o Anexado depois. O botão **Anexação total (70%)** passa 70% de tudo ao Vencedor e exclui o Anexado (o restante se perde). Os 70% ficam na constante `TOTAL_ANNEX_PCT` do `app.js`. Tecnologia, níveis, estabilidade, burocracia e urbanização não mudam; ajuste na aba Dados dos países. Os valores ficam **pendentes** até o "Confirmar envio da atualização".
- **Bandeiras (aba do ADM):** escolha um país, envie uma imagem (reduzida automaticamente) e salve. Serve para países novos e para os que já existem; "Voltar à bandeira padrão" desfaz.
- **Fórmulas:** ficam na função `calcCountry` do `app.js` (cada linha diz de qual célula da planilha veio). Para mudar uma regra, edite ali.

## Estrutura dos dados (Firestore)

- `cdata_draft/{codigoPais}`: rascunho do ADM (`v` = valores digitados)
- `cdata_pub/{codigoPais}`: publicado, detalhado (`v`, `calc`, `publishedAt`) — o player lê só o do próprio país
- `cdata_public/all`: publicado, versão arredondada para a página pública (`countries`)
- `meta/countries`: `{ custom: [países criados], removed: [códigos excluídos] }`
- `flags/{codigoPais}`: bandeira enviada pelo ADM (`dataUrl`)

- `players/{codigoPais}`: país, nome, e-mail, hash da senha
- `meta/game`: `{ currentTurn }`
- `actions/{turno}_{codigoPais}`: ações enviadas
- `results/{turno}_{codigoPais}`: julgamento do ADM (`actions` com dado e resultado, `stats`, `prod`, `judgedAt`)
- `news_items/{id}` e `war_items/{id}`: uma notícia/guerra (`turn`, `title`, `text`, autor e datas)
- `news/{turno}` e `wars/{turno}`: formato antigo (`{ text }`), ainda exibido se existir

## Limitações importantes (segurança)

Os dados detalhados dos países (`cdata_pub`) ficam no mesmo banco aberto: a página pública só carrega a versão arredondada, mas quem souber usar as ferramentas do navegador consegue ler os valores exatos de qualquer país.

Como o site é estático, **toda a verificação acontece no navegador**. Na prática isso significa que quem souber mexer nas ferramentas do navegador pode, por exemplo, ver a senha de ADM no código ou ler dados de outros países (inclusive Resultados). Para um jogo entre amigos isso costuma bastar; se um dia precisar de segurança real, o caminho é usar Firebase Authentication + regras de segurança do Firestore. Dica: use senhas de jogo que você não usa em mais nenhum lugar.

## Ajustes rápidos

- **Lista de países:** edite `COUNTRIES_RAW` no início do `app.js` (formato `codigo-da-bandeira|Nome`). As bandeiras vêm de flagcdn.com (versões atuais); só Tchecoslováquia e Iugoslávia têm bandeira histórica desenhada.
- **Senha/usuários ADM:** constantes `ADMIN_USERS` e `ADMIN_PASS` no topo do `app.js`.
- **Quantidade de ações, caracteres e turnos:** `N_INTERNAS`, `N_EXTERNAS`, `MAX_CHARS`, `MAX_TURNS`.

## Versão 9 — Ativos, Reserva e Estoque (Marinha, Aeronáutica e Veículos)

Na aba **Dados dos países → Detalhes**, cada tipo de navio, avião e veículo agora tem 4 campos: **Ativos, Reserva, Estoque e Total**.
- Aumentou a Reserva ou o Estoque → os Ativos diminuem sozinhos (o total não muda).
- Para comprar/perder unidades, mude o **Total** (ele mexe primeiro nos Ativos).
- Manutenção = custo × (Ativos + Reserva × 25% + Estoque × 10%). Os valores 25% e 10% ficam em `RESERVA_PCT` e `ESTOQUE_PCT` no `app.js`.
- Veículos e Arsenal Especial agora têm manutenção **calculada** (antes era digitada). O Arsenal não tem Reserva/Estoque.
- Marinha: a planilha não tem fórmula de manutenção, então o campo "Manutenção" continua digitado à mão.
- Aeronáutica: a fórmula da planilha está deslocada duas colunas; o site copia a planilha. Para usar os custos alinhados, troque `AE_USAR_FORMULA_CORRIGIDA` para `true`.
- `dados-iniciais.js` foi refeito com a planilha nova (tudo entra como "Ativos").

## Versão 10 — Aba "Fórmulas" e jogadores movem unidades
- ADM → **Fórmulas**: todos os custos por unidade (Marinha, Aeronáutica, Veículos, Arsenal), % do orçamento, salários, % de reserva/estoque. Mude, veja o efeito no "país de exemplo", clique em **Salvar fórmulas** e depois em **Reenviar todos os países com as fórmulas novas** (para os jogadores verem o orçamento recalculado).
- Jogadores: no quadro "Dados do seu país" (Marinha/Aeronáutica/Veículos) podem mover unidades entre Ativos, Reserva e Estoque. A mudança vale na hora e também atualiza o rascunho do ADM.

## Versão 13 — Produção dentro das ações internas
- Jogador: em cada uma das 10 **ações internas** há um seletor **Ação normal / Produção**. Em "Produção" escolhe a categoria (Aeronaves, Terrestres, Navios, Arsenal Especial) e marca os veículos com a quantidade. Não aparece a duração para o jogador. Aba **2 · Produções** mostra pedidos aguardando julgamento, em andamento (barra de progresso) e concluídos.
- ADM: a ação de produção é julgada como qualquer ação interna (um dado e o resultado); o cronograma gerado pelo dado aparece só para o ADM. Aba **Produções** lista tudo (eventos em destaque).
- **Definir turno atual**: avançar entrega o que venceu nos Ativos; voltar desfaz as entregas e deixa os julgamentos "Desfeitos" (textos mantidos, é preciso reenviar).
- Regras e durações: `prodPlan` no app.js; durações editáveis em ADM → Fórmulas.

## Versão 14 — Imagens e guerras com eventos
- ADM → **Notícias e Guerras**: notícias aceitam até 6 imagens (reduzidas no navegador e guardadas na coleção `media`).
- **Guerras**: crie a guerra (nome, descrição, situação, imagens) e adicione eventos/batalhas a ela, cada um com título, texto, turno e imagens. Jogadores veem as guerras na aba "Guerras", com os eventos até o turno que estão vendo. Textos antigos de guerra aparecem em "Registros antigos" e podem ser movidos para uma guerra.

## Versão 15 — Projetos próprios, frota com ficha e capacidade de produção
- **Aba "3 · Projetos" (jogador):** botão "Criar novo projeto" abre os construtores (aeronaves, helicópteros, drones, veículos, navios e infantaria) dentro do site, com o nível tecnológico travado no do país (niv_ae, niv_ex ou niv_mr; se não houver, usa a tecnologia civil). O projeto precisa de nome. Ao salvar, vai para a coleção `fleet` com preço por unidade, ficha e Ativos/Reserva/Estoque zerados.
- **Produção:** na ação interna → Produção, além dos tipos genéricos aparece "Seus projetos (com nome e ficha)". Existe também a categoria **Infantaria (esquadras próprias)**. A fila de produção mostra o nome do projeto. Ao ser entregue, o projeto vai para os Ativos dele. Esquadras também somam em Conscritos/Regulares/Mercenários/Operadores.
- **Manutenção:** projeto próprio usa o PREÇO DO PROJETO: preço × (ativos + reserva×25% + estoque×10%). Isso é gravado nos campos automáticos `dz_ae`, `dz_vc`, `dz_mr` e `dz_ex` (equipamento das esquadras) e somado na manutenção de cada área. Os genéricos continuam com os preços da aba Fórmulas.
- **Capacidade de produção:** a capacidade do país (campos "Capacidade de produção" da Aeronáutica, Marinha, Veículos e Arsenal) agora trava os pedidos. Cada unidade ocupa 1 ponto (mude por tipo com `FORM['p_' + tipo]`). Fica ocupado o que ainda não foi entregue mais os pedidos aguardando julgamento; conforme as entregas acontecem a capacidade volta. Capacidade 0 ou vazia = sem limite. A infantaria não usa capacidade.
- **ADM → aba Projetos:** lista todos os projetos de todos os países e permite editar Ativos/Reserva/Estoque (a manutenção é recalculada) e excluir.
- **Arquivos novos:** `aeronaves.html`, `helicopteros.html`, `drones.html`, `terra.html`, `mar.html`, `infantaria.html` e `builders.css` (visual dos construtores). Eles só funcionam dentro do jogo com `?embed=1`; abertos sozinhos continuam funcionando como antes.

## Versão 16 — Negócios entre países
- **Decretar venda (ações externas):** cada ação externa pode ser "Ação normal" ou "Decretar venda". O vendedor escolhe o país comprador, o tipo de equipamento e marca o que quer vender (genéricos e projetos próprios, só Ativos ainda não oferecidos), define o VALOR DA VENDA (campo de orçamento), as parcelas (1 a 12) e os juros por parcela. Ao enviar o turno, a oferta (`sales`) nasce com status "oferta".
- **Fluxo:** comprador aceita ou recusa na aba "4 · Negócios" → o ADM confirma ou nega na aba "Negócios" do painel ADM → ao confirmar, o equipamento muda de dono (projetos próprios mantêm nome, ficha e preço e passam a pesar na manutenção do comprador; esquadras também somam nos soldados) e as parcelas são criadas.
- **Parcelas:** a parcela n vale preço/N × (1 + juros% × (n−1)) e vence no turno da confirmação + (n−1). O comprador clica em **Pagar** (o valor sai do orçamento dele e entra no do vendedor, naquele turno) ou em **Calotar** (nada é transferido e o calote aparece destacado para o ADM). O movimento de caixa usa os campos automáticos `neg_ent` e `neg_sai` e é zerado quando o ADM troca o turno; parcelas futuras voltam a valer no turno em que forem pagas.
- **Licitação:** em "Negócios", qualquer player pode abrir uma licitação (o que quer comprar, quantidade, requisitos, orçamento máximo). Os outros países fazem ofertas escolhendo itens do próprio estoque, valor, parcelas, juros e um texto. O dono da licitação aceita uma oferta, que vira uma venda aguardando confirmação do ADM.
- **Projetos:** o player agora pode redistribuir Ativos, Reserva e Estoque dos próprios projetos (a soma deve continuar igual).
