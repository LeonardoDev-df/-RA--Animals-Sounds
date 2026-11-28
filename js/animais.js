/**
 * Catálogo de animais — fonte única usada pela RA, pelo visualizador 3D e pela página inicial.
 *
 * Para adicionar um animal:
 *  1. Otimize o modelo:   python tools/otimizar_modelos.py original.glb modelos/<id>.glb
 *  2. Gere o marcador:    python tools/gerar_marcadores.py emoji 🦒 marcadores/<id>
 *     (e confira com:     python tools/gerar_marcadores.py verificar marcadores/*.patt)
 *  3. Coloque o som em sons/ e adicione uma entrada abaixo.
 *  4. Gere a narração:   python tools/gerar_narracao.py <id>
 *
 * Campos:
 *  - descricao: audiodescrição (como o animal é visualmente), lida na narração.
 *  - narracao: MP3 gerado com voz neural (python tools/gerar_narracao.py).
 *  - comida: emoji usado na interação "Dar comida".
 *  - giro: rotação (graus, eixo vertical) para o animal aparecer de três-quartos.
 *  - tamanho: tamanho relativo no marcador (1 = padrão).
 */
window.ANIMAIS = [
  {
    id: "crocodilo",
    nome: "Crocodilo",
    cientifico: "Família Crocodylidae",
    emoji: "🐊",
    cor: "#5b8c3a",
    modelo: "modelos/crocodilo.glb",
    som: "sons/Kro.mp3",
    marcador: "marcadores/kroc",
    giro: 0,
    tamanho: 1.25,
    habitat: "Rios, lagos e pântanos de regiões tropicais",
    alimentacao: "Carnívoro: peixes, aves e mamíferos",
    curiosidade:
      "Os crocodilos existem há milhões de anos, desde a época dos dinossauros. Parados, conseguem ficar mais de uma hora debaixo d'água sem respirar.",
    descricao:
      "Um crocodilo de corpo comprido e baixo, com a pele grossa coberta de escamas em tons de verde e marrom. Ele tem quatro patas curtas, uma cauda longa e forte e um focinho comprido, com a boca cheia de dentes pontudos.",
    comida: "🐟",
    narracao: "sons/narracao/crocodilo.mp3",
  },
  {
    id: "cobra",
    nome: "Cobra",
    cientifico: "Subordem Serpentes",
    emoji: "🐍",
    cor: "#7a9a2e",
    modelo: "modelos/cobra.glb",
    som: "sons/snake.mp3",
    marcador: "marcadores/cobra",
    giro: 0,
    tamanho: 1.1,
    habitat: "Todos os continentes, menos a Antártida",
    alimentacao: "Carnívora: roedores, aves, ovos e insetos",
    curiosidade:
      "As cobras sentem cheiros com a língua. Ela é dividida em duas pontas para perceber odores que vêm de lados diferentes.",
    descricao:
      "Uma cobra enrolada, de corpo longo e fino, sem patas. As escamas formam desenhos em tons de marrom e bege. A cabeça é pequena, com olhos redondos e uma língua fina dividida em duas pontas.",
    comida: "🐭",
    narracao: "sons/narracao/cobra.mp3",
  },
  {
    id: "golfinho",
    nome: "Golfinho",
    cientifico: "Família Delphinidae",
    emoji: "🐬",
    cor: "#2f7fb5",
    modelo: "modelos/golfinho.glb",
    som: "sons/golfi.mp3",
    marcador: "marcadores/Golfinho",
    giro: 0,
    tamanho: 1.1,
    habitat: "Oceanos de todo o mundo e alguns rios",
    alimentacao: "Peixes e lulas",
    curiosidade:
      "Golfinhos são mamíferos e respiram ar. Por isso sobem à superfície para respirar pelo orifício no alto da cabeça. Eles dormem com metade do cérebro de cada vez.",
    descricao:
      "Um golfinho cinza, de corpo liso e alongado, saltando como se estivesse no mar. Ele tem um focinho fino, uma nadadeira no alto das costas, duas nadadeiras laterais e a cauda achatada.",
    comida: "🐟",
    narracao: "sons/narracao/golfinho.mp3",
  },
  {
    id: "pantera",
    nome: "Pantera-negra",
    cientifico: "Panthera pardus / Panthera onca",
    emoji: "🐈‍⬛",
    cor: "#3b3b4f",
    modelo: "modelos/pantera.glb",
    som: "sons/panter.mp3",
    marcador: "marcadores/Pantera",
    giro: 0,
    tamanho: 1,
    habitat: "Florestas da África, da Ásia e das Américas",
    alimentacao: "Carnívora: cervos, macacos e javalis",
    curiosidade:
      "A pantera-negra não é uma espécie separada: é um leopardo ou uma onça-pintada com pelagem escura. As pintas continuam lá, escondidas no pelo preto.",
    descricao:
      "Uma pantera-negra, um grande felino de pelo preto e brilhante, com corpo musculoso e patas fortes. Ela está agachada como quem prepara um bote, com a cabeça baixa, olhos claros atentos e a cauda comprida.",
    comida: "🥩",
    narracao: "sons/narracao/pantera.mp3",
  },
  {
    id: "cachorro",
    nome: "Cachorro",
    cientifico: "Canis familiaris",
    emoji: "🐕",
    cor: "#b07a3f",
    modelo: "modelos/cachorro.glb",
    som: "sons/dog.mp3",
    marcador: "marcadores/cachorro",
    giro: 0,
    tamanho: 1,
    habitat: "Vive com as pessoas no mundo todo",
    alimentacao: "Onívoro: ração, carne e vegetais",
    curiosidade:
      "O olfato do cachorro é dezenas de milhares de vezes mais sensível que o nosso. Os cães vivem ao lado dos seres humanos há mais de quinze mil anos.",
    descricao:
      "Um cachorro de porte grande e pelo curto cor de caramelo, parado em pé sobre as quatro patas. Ele tem orelhas caídas, focinho comprido, olhos escuros e a cauda baixa.",
    comida: "🦴",
    narracao: "sons/narracao/cachorro.mp3",
  },
  {
    id: "gato",
    nome: "Gato",
    cientifico: "Felis catus",
    emoji: "🐈",
    cor: "#c48a2c",
    modelo: "modelos/gato.glb",
    som: "sons/cat.mp3",
    marcador: "marcadores/gato",
    giro: 0,
    tamanho: 0.9,
    habitat: "Vive com as pessoas no mundo todo",
    alimentacao: "Carnívoro: ração, peixes e pequenos animais",
    curiosidade:
      "Os gatos dormem de doze a dezesseis horas por dia. Eles ronronam quando estão felizes, mas também para se acalmar.",
    descricao:
      "Um gato de pelo laranja com listras mais escuras, em pé sobre as quatro patas. Ele tem orelhas pontudas, bigodes, olhos atentos e a cauda levantada para cima.",
    comida: "🐟",
    narracao: "sons/narracao/gato.mp3",
  },
  {
    id: "cervo",
    nome: "Cervo",
    cientifico: "Família Cervidae",
    emoji: "🦌",
    cor: "#8a5a2b",
    modelo: "modelos/cervo.glb",
    som: "sons/deer.mp3",
    marcador: "marcadores/cervo",
    giro: 0,
    tamanho: 1.1,
    habitat: "Florestas, campos e pântanos — no Brasil vive o cervo-do-pantanal",
    alimentacao: "Herbívoro: folhas, brotos e frutos",
    curiosidade:
      "Os chifres dos cervos machos caem e crescem de novo todos os anos. Enquanto crescem, ficam cobertos por uma pele macia chamada veludo.",
    descricao:
      "Um cervo de pelo marrom-claro e barriga branca, parado em pé, com pernas longas e finas. Na cabeça ele tem grandes chifres ramificados, parecidos com galhos de árvore, e orelhas grandes.",
    comida: "🌿",
    narracao: "sons/narracao/cervo.mp3",
  },
  {
    id: "leopardo",
    nome: "Leopardo",
    cientifico: "Panthera pardus",
    emoji: "🐆",
    cor: "#c9932e",
    modelo: "modelos/leopardo.glb",
    som: "sons/leopard.mp3",
    marcador: "marcadores/leopardo",
    giro: 0,
    tamanho: 1,
    habitat: "Savanas e florestas da África e da Ásia",
    alimentacao: "Carnívoro: antílopes, macacos e aves",
    curiosidade:
      "O leopardo é um ótimo escalador: ele sobe em árvores carregando presas mais pesadas que ele mesmo, para comer longe de outros predadores.",
    descricao:
      "Um leopardo de pelo amarelo-dourado coberto de manchas pretas em forma de roseta. Tem corpo esguio e musculoso, patas fortes, cabeça arredondada e uma cauda longa.",
    comida: "🥩",
    narracao: "sons/narracao/leopardo.mp3",
  },
  {
    id: "rinoceronte",
    nome: "Rinoceronte",
    cientifico: "Família Rhinocerotidae",
    emoji: "🦏",
    cor: "#6f7680",
    modelo: "modelos/rinoceronte.glb",
    som: "sons/Rino.mp3",
    marcador: "marcadores/rinoceronte",
    giro: 0,
    tamanho: 1.1,
    habitat: "Savanas e florestas da África e da Ásia",
    alimentacao: "Herbívoro: capim, folhas e galhos",
    curiosidade:
      "O chifre do rinoceronte é feito de queratina, o mesmo material das nossas unhas e cabelos. Várias espécies estão ameaçadas de extinção.",
    descricao:
      "Um rinoceronte grande e pesado, de pele cinza grossa, cheia de dobras, parecendo uma armadura. Ele tem pernas curtas e fortes, orelhas pequenas e dois chifres no focinho, um grande na frente e um menor atrás.",
    comida: "🌿",
    narracao: "sons/narracao/rinoceronte.mp3",
  },
  {
    id: "elefante",
    nome: "Elefante",
    cientifico: "Família Elephantidae",
    emoji: "🐘",
    cor: "#7d8a96",
    modelo: "modelos/elefante.glb",
    som: null, // ainda sem arquivo de som — o botão "Som" fica oculto
    marcador: "marcadores/elefante",
    giro: 0,
    tamanho: 1.2,
    habitat: "Savanas e florestas da África e da Ásia",
    alimentacao: "Herbívoro: capim, frutas, cascas e raízes",
    curiosidade:
      "O elefante é o maior animal terrestre. A tromba tem dezenas de milhares de músculos e serve para respirar, beber água, pegar comida e até cumprimentar.",
    descricao:
      "Um elefante enorme, de pele cinza e enrugada, com quatro pernas grossas como colunas. Tem orelhas grandes, uma tromba longa que chega perto do chão e duas presas brancas e curvas ao lado da tromba.",
    comida: "🍉",
    narracao: "sons/narracao/elefante.mp3",
  },
];

window.animalPorId = (id) => window.ANIMAIS.find((a) => a.id === id);
