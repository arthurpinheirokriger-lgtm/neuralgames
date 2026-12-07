export const PROTOCOLO = "1.2.0";

export type ToolDef = {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  modelo: Record<string, unknown>;
};

export const TOOLS: ToolDef[] = [
  {
    name: "jogo.definir",
    description:
      "Cria ou atualiza a ficha. Plataforma 2D: pulo com folga, corrida e pisão no inimigo (cair em cima elimina, encostar de lado obedece a regra). Top-down 2D: vida 3, encostar no inimigo tira vida em vez de matar na hora, a menos que uma regra diga derrota. Chão largo repete o sprite.",
    inputSchema: {
      type: "object",
      properties: {
        titulo: { type: "string" },
        genero: {
          type: "string",
          enum: ["plataforma", "topdown", "direcao", "puzzle", "corrida", "tiro", "aventura", "tabuleiro", "narrativa", "outro"],
        },
        dimensao: { type: "string", enum: ["2d", "3d"] },
        resumo: { type: "string" },
        vitoria: { type: "string" },
        derrota: { type: "string" },
        fundo: { type: "string", description: "Cor da tela: nome ou #rrggbb" },
        largura: { type: "number" },
        altura: { type: "number" },
        sol: { type: "number", description: "Posição do sol, 0 na esquerda e 1 na direita." },
        forca: { type: "number", description: "Força da luz, de 0 a 1." },
        reflexo: { type: "number", description: "Reflexo do chão e dos materiais, de 0 a 1." },
        gravidade: { type: "number" },
        pulo: { type: "number" },
        cena: { type: "string", enum: ["javascript", "python", "cpp"] },
      },
    },
    modelo: {
      titulo: "Travessia",
      genero: "plataforma",
      dimensao: "2d",
      resumo: "Um personagem atravessa plataformas até um ponto.",
      vitoria: "Chegar ao ponto marcado como meta.",
      derrota: "Cair fora da tela.",
      largura: 480,
      altura: 270,
      fundo: "#14181d",
    },
  },
  {
    name: "entidade.criar",
    description:
      "Acrescenta uma entidade ao jogo: jogador, obstáculo, meta, item, inimigo, cenário, npc ou decoração. Forma retângulo, círculo ou cápsula. Coordenadas em pixels da tela; z e profundidade só existem no documento 3D.",
    inputSchema: {
      type: "object",
      required: ["nome"],
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        papel: {
          type: "string",
          enum: ["jogador", "obstaculo", "meta", "item", "inimigo", "cenario", "npc", "decoracao"],
        },
        forma: { type: "string", enum: ["retangulo", "circulo", "capsula"] },
        x: { type: "number" },
        y: { type: "number" },
        z: { type: "number" },
        largura: { type: "number" },
        altura: { type: "number" },
        profundidade: { type: "number" },
        cor: { type: "string" },
        asset: { type: "string", description: "Atalho (jogador, grama, moeda) ou id pack/nome. nenhum = só a cor." },
        solido: { type: "boolean" },
        notas: { type: "string" },
      },
    },
    modelo: {
      id: "jogador",
      nome: "Jogador",
      papel: "jogador",
      forma: "capsula",
      x: 48,
      y: 160,
      largura: 28,
      altura: 48,
      cor: "osso",
      asset: "jogador",
      solido: true,
    },
  },
  {
    name: "entidade.atualizar",
    description: "Altera campos de uma entidade existente pelo id. Campos omitidos ficam como estão.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        papel: { type: "string" },
        forma: { type: "string" },
        x: { type: "number" },
        y: { type: "number" },
        z: { type: "number" },
        largura: { type: "number" },
        altura: { type: "number" },
        profundidade: { type: "number" },
        cor: { type: "string" },
        asset: { type: "string" },
        solido: { type: "boolean" },
        notas: { type: "string" },
      },
    },
    modelo: { id: "jogador", x: 80, y: 140 },
  },
  {
    name: "entidade.remover",
    description: "Remove uma entidade pelo id. Fases que a citavam deixam de citá-la.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "jogador" },
  },
  {
    name: "regra.criar",
    description: "Grava uma regra que a cena e a prova executam. quando: toca meta, toca inimigo, toca item, toca <id> ou cai. entao: vitoria, derrota, proxima ou esconde. Condição ou efeito fora disso é recusado e a regra não é gravada.",
    inputSchema: {
      type: "object",
      required: ["quando", "entao"],
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        quando: { type: "string" },
        entao: { type: "string" },
      },
    },
    modelo: { id: "vencer", nome: "Vitória", quando: "toca meta", entao: "vitoria" },
  },
  {
    name: "regra.remover",
    description: "Remove uma regra pelo id.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "vencer" },
  },
  {
    name: "fase.criar",
    description: "Grava uma fase: nome, objetivo e a lista de ids de entidades que entram nela.",
    inputSchema: {
      type: "object",
      required: ["nome"],
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        objetivo: { type: "string" },
        entidades: { type: "array", items: { type: "string" } },
      },
    },
    modelo: { id: "fase-1", nome: "Fase 1", objetivo: "Chegar à meta.", entidades: ["jogador", "meta"] },
  },
  {
    name: "fase.remover",
    description: "Remove uma fase pelo id.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "fase-1" },
  },
  {
    name: "jogo.ler",
    description: "Devolve uma linha curta: título, gênero, cada peça com id e posição, e os erros. Não altera o documento.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "asset.listar",
    description:
      "Lista no máximo 8 nomes. Sem busca, devolve as categorias e os atalhos. Com busca, uma categoria (natureza, carro) ou um pedaço do nome.",
    inputSchema: {
      type: "object",
      properties: {
        busca: { type: "string" },
        limite: { type: "number" },
      },
    },
    modelo: { busca: "slime" },
  },
  {
    name: "codigo.escrever",
    description:
      "Grava código. javascript com function tick, python com def tick ou c++ com void tick() entram na cena. api.tecla, api.impulso, api.pular, api.animar, api.salvar, api.carregar, api.botao. Sem tick, python e c++ ficam no terminal.",
    inputSchema: {
      type: "object",
      required: ["linguagem", "texto"],
      properties: {
        linguagem: { type: "string", enum: ["javascript", "python", "cpp"] },
        texto: { type: "string" },
      },
    },
    modelo: {
      linguagem: "javascript",
      texto: "function tick(api) {\n  if (api.tecla('KeyD')) api.impulso(1, 0);\n}\n",
    },
  },
  {
    name: "codigo.rodar",
    description: "Executa o arquivo no terminal. Quem move a cena é o tick, em javascript ou python.",
    inputSchema: {
      type: "object",
      properties: {
        linguagem: { type: "string", enum: ["javascript", "python", "cpp"] },
        texto: { type: "string" },
      },
    },
    modelo: { linguagem: "python" },
  },
  {
    name: "motor.provar",
    description:
      "Roda sem desenhar. A linha diz o resultado, o frame, a regra, a entidade e, se travar, onde. fase escolhe qual fase provar. Não altera o documento. segundos inválido (zero, negativo, não numérico ou acima de 12) é recusado.",
    inputSchema: {
      type: "object",
      properties: {
        segundos: { type: "number", description: "Até 12. Padrão 6." },
        fase: { type: "string", description: "Id da fase. Vazio usa a fase atual." },
      },
    },
    modelo: { segundos: 6 },
  },
  {
    name: "play_test",
    description:
      "Prova o jogo sem desenhar, como motor.provar, e devolve o resultado, o quadro, a trilha e onde falhou. Não altera o documento. proposta, se vier, é uma lista de chamadas (entidade.atualizar, entidade.criar, peca.mudar) devolvida nesta resposta, sem gravar e sem ficar guardada. A prévia mostra a tabela; a pessoa testa numa cópia e só depois põe no jogo. A IA não grava e não aprova. segundos até 12, padrão 6. Zero, negativo, não numérico ou acima de 12 é recusado. A prova sempre termina: vitória, derrota, travado ou sem_fim, com o lugar quando não há fim. causa, se vier, é a frase da IA — o app não inventa causa.",
    inputSchema: {
      type: "object",
      properties: {
        segundos: { type: "number", description: "Até 12. Padrão 6." },
        fase: { type: "string", description: "Id da fase. Vazio usa a fase atual." },
        causa: { type: "string", description: "Frase da IA sobre a causa. Opcional." },
        proposta: {
          type: "array",
          description: "Chamadas do conserto, sem aplicar. Cada item tem name e arguments.",
          items: { type: "object" },
        },
      },
    },
    modelo: { segundos: 6 },
  },
  {
    name: "fase.usar",
    description: "Troca a fase visível. A prévia e a prova passam a usar só as entidades dessa fase.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "fase-1" },
  },
  {
    name: "peca.mudar",
    description: "Muda um campo de uma entidade e devolve a leitura nova. Não reenvie o jogo inteiro.",
    inputSchema: {
      type: "object",
      required: ["id", "campo", "valor"],
      properties: {
        id: { type: "string" },
        campo: { type: "string", enum: ["x", "y", "z", "asset", "papel", "solido", "largura", "altura", "cor", "nome", "notas"] },
        valor: {},
      },
    },
    modelo: { id: "jogador", campo: "asset", valor: "heroi3d" },
  },
  {
    name: "mapa.definir",
    description: "Sala no estilo Godot. 2D é TileMap: = grama, # pedra, ^ só de cima, * espinho, . mato, J jogador, I moeda, M meta, E inimigo. A colisão fica no ladrilho. No 3D a mesma grade vira GridMap de blocos. andares empilha até 8 pisos acima do chão.",
    inputSchema: {
      type: "object",
      required: ["grade"],
      properties: {
        grade: { type: "array", items: { type: "string" } },
        andares: { type: "array", items: { type: "array", items: { type: "string" } }, description: "Pisos acima do chão, cada um uma grade." },
        celula: { type: "number" },
      },
    },
    modelo: { celula: 32, grade: ["#####", "#J.M#", "#.E.#", "#####"], andares: [["#...#", "#...#", "#####"]] },
  },
  {
    name: "rig.criar",
    description: "Põe um rig humano na entidade 3D: quadril, tronco, cabeca, braco-e, braco-d, perna-e, perna-d. Se o modelo já tem esqueleto ou partes, usa os dele. Sem isso, a malha dobra pelos ossos novos.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "jogador" },
  },
  {
    name: "rig.ler",
    description: "Devolve os ossos do rig e os clipes gravados. Não altera o documento.",
    inputSchema: { type: "object", properties: { id: { type: "string" } } },
    modelo: { id: "jogador" },
  },
  {
    name: "animacao.criar",
    description: "Grava um clipe que o rig toca quando o estado combina. ossos é um atalho: número vira rotação X e o motor faz o retorno. quadros é a lista t + poses. estados: parado, anda, pula, cai ou um nome de api.animar.",
    inputSchema: {
      type: "object",
      required: ["estado"],
      properties: {
        id: { type: "string" },
        estado: { type: "string" },
        duracao: { type: "number" },
        loop: { type: "boolean" },
        ossos: { type: "object" },
        quadros: { type: "array" },
      },
    },
    modelo: { id: "andar", estado: "anda", duracao: 0.6, ossos: { "perna-e": 40, "perna-d": -40, "braco-e": -35, "braco-d": 35 } },
  },
  {
    name: "animacao.remover",
    description: "Remove um clipe pelo id.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "andar" },
  },
  {
    name: "som.definir",
    description: "Liga o som e escolhe a música de fundo pelo id do repertório, como musica/jingles_HIT00. musicaVolume e efeitoVolume vão de 0 a 1. repertorio.listar mostra os ids.",
    inputSchema: { type: "object", properties: { ativo: { type: "boolean" }, musica: { type: "string" }, musicaVolume: { type: "number" }, efeitoVolume: { type: "number" } } },
    modelo: { ativo: true, musica: "musica/jingles_HIT00" },
  },
  {
    name: "efeito.criar",
    description: "Coloca um efeito 2D e 3D na cena: explosao, fogo, fumaca, faisca, magia, poeira, estrela, luz, impacto ou cura. quem gruda o efeito numa entidade.",
    inputSchema: {
      type: "object",
      required: ["tipo"],
      properties: { id: { type: "string" }, tipo: { type: "string" }, x: { type: "number" }, y: { type: "number" }, z: { type: "number" }, quem: { type: "string" } },
    },
    modelo: { id: "fogueira", tipo: "fogo", x: 80, y: 120 },
  },
  {
    name: "pixel.criar",
    description: "Desenha um sprite de pixel art. grade é uma lista de linhas. Ponto é vazio. Letras: k preto, w branco, r vermelho, g verde, b azul, y amarelo, o laranja, p roxo, n marrom, c ciano, e cinza, s pele, m musgo. O id vira o asset da entidade.",
    inputSchema: {
      type: "object",
      required: ["nome", "grade"],
      properties: { id: { type: "string" }, nome: { type: "string" }, grade: { type: "array", items: { type: "string" } } },
    },
    modelo: { id: "pixel/espada", nome: "Espada", grade: ["..y..", ".yyy.", "y.y.y", "..n..", "..n.."] },
  },
  {
    name: "item.definir",
    description: "Define um item com dano, área, recarga e efeito. evento usa dispara com a tecla F. evento toca ou inimigo dispara sozinho quando o inimigo está na área. efeito é explosao, fogo, fumaca, faisca, magia, poeira, estrela, luz, impacto ou cura. A resposta traz o código do item. O motor já executa.",
    inputSchema: {
      type: "object",
      required: ["nome"],
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        dano: { type: "number" },
        area: { type: "number" },
        recarga: { type: "number" },
        evento: { type: "string", enum: ["usa", "toca", "inimigo"] },
        efeito: { type: "string" },
      },
    },
    modelo: { id: "espada", nome: "Espada", dano: 2, area: 36, recarga: 0.45, evento: "usa", efeito: "impacto" },
  },
  {
    name: "camera.definir",
    description: "Enquadra a cena no 2D e no 3D. modo seguir acompanha o jogador com zona morta e suavização, fixa não anda, sala mostra o mapa. zoom 0 é automático, de 1 a 4 aproxima. folga adianta a câmera. margem é a zona morta. tremor balança a tela quando o jogador leva dano.",
    inputSchema: {
      type: "object",
      properties: {
        modo: { type: "string", enum: ["seguir", "fixa", "sala"] },
        zoom: { type: "number" },
        folga: { type: "number" },
        tremor: { type: "number" },
        margem: { type: "number", description: "Zona morta da câmera, de 0 a 0.45 da tela." },
      },
    },
    modelo: { modo: "seguir", zoom: 2, folga: 0.15, tremor: 6, margem: 0.18 },
  },
  {
    name: "fundo.criar",
    description: "Adiciona uma camada de parallax atrás da cena. fator 0 fica grudado na câmera, 1 anda junto com o mundo. Use duas ou três para profundidade.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        cor: { type: "string" },
        fator: { type: "number" },
        y: { type: "number" },
        altura: { type: "number" },
      },
    },
    modelo: { id: "serra", cor: "musgo", fator: 0.25, y: 70, altura: 48 },
  },
  {
    name: "luz.criar",
    description: "Acende uma luz de ponto no 2D e no 3D. x e y são o chão. z é a altura no 3D. cor é nome ou #rrggbb. raio e forca controlam o alcance.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        x: { type: "number" },
        y: { type: "number" },
        z: { type: "number" },
        cor: { type: "string" },
        raio: { type: "number" },
        forca: { type: "number" },
      },
    },
    modelo: { id: "tocha", x: 180, y: 120, z: 48, cor: "ambar", raio: 160, forca: 1.4 },
  },
  {
    name: "marco.criar",
    description: "Grava um checkpoint. Quando o jogador passa por ele, De novo volta nesse ponto em vez do começo.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        x: { type: "number" },
        y: { type: "number" },
        largura: { type: "number" },
        altura: { type: "number" },
      },
    },
    modelo: { id: "fogueira", nome: "Fogueira", x: 320, y: 140 },
  },
  {
    name: "prefab.criar",
    description: "Guarda um conjunto de peças reutilizável. pecas usam x e y relativos à origem. papel, nome, largura, altura, cor e asset seguem a entidade.",
    inputSchema: {
      type: "object",
      required: ["nome", "pecas"],
      properties: { id: { type: "string" }, nome: { type: "string" }, pecas: { type: "array" } },
    },
    modelo: {
      id: "baú",
      nome: "Baú",
      pecas: [
        { nome: "Baú", papel: "item", x: 0, y: 0, largura: 28, altura: 22, cor: "ambar" },
        { nome: "Moeda", papel: "item", x: 32, y: -8, largura: 16, altura: 16, cor: "ambar" },
      ],
    },
  },
  {
    name: "prefab.colocar",
    description: "Carimba um prefab no mapa. x e y são a origem.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" }, x: { type: "number" }, y: { type: "number" } } },
    modelo: { id: "baú", x: 200, y: 160 },
  },
  {
    name: "producao.ler",
    description: "Diz o que já está pronto e o que falta para a cena ficar jogável: jogador, objetivo, cena, câmera, som, luz, checkpoint, regra e teste.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "repertorio.listar",
    description: "Lista músicas, sons e sprites de efeito livres de copyright. busca pode ser musica, som, efeito, fogo, punch, jingles.",
    inputSchema: { type: "object", properties: { busca: { type: "string" }, limite: { type: "number" } } },
    modelo: { busca: "musica", limite: 8 },
  },
  {
    name: "painel.criar",
    description: "Cria um elemento de interface. tipo texto, barra ou botao. x e y são a porcentagem da tela, de 0 a 100. O botão a cena lê com api.botao(id).",
    inputSchema: {
      type: "object",
      required: ["texto"],
      properties: {
        id: { type: "string" },
        tipo: { type: "string", enum: ["texto", "barra", "botao"] },
        texto: { type: "string" },
        x: { type: "number" },
        y: { type: "number" },
        valor: { type: "number" },
        maximo: { type: "number" },
      },
    },
    modelo: { id: "vidas", tipo: "texto", texto: "Vidas 3", x: 4, y: 8 },
  },
  {
    name: "fala.criar",
    description: "Grava uma fala. Aparece quando o jogador toca a entidade quem.",
    inputSchema: {
      type: "object",
      required: ["quem", "texto"],
      properties: { id: { type: "string" }, quem: { type: "string" }, texto: { type: "string" } },
    },
    modelo: { id: "oi", quem: "npc", texto: "A meta fica à direita." },
  },
  {
    name: "teste.criar",
    description: "Grava um teste. ate é vitoria, derrota ou o id de uma entidade. Sem passos, o teste joga sozinho: vai à meta, pula buraco e desvia de inimigo. passos é o roteiro: direita, esquerda, cima, baixo, pular, esperar.",
    inputSchema: {
      type: "object",
      required: ["ate"],
      properties: { id: { type: "string" }, ate: { type: "string" }, segundos: { type: "number" }, passos: { type: "array" } },
    },
    modelo: { id: "chega", ate: "vitoria", segundos: 6, passos: [{ acao: "direita", segundos: 1 }, { acao: "pular", segundos: 0.4 }] },
  },
  {
    name: "motor.testar",
    description: "Roda todos os testes e diz qual passou, em qual frame, e o que era esperado.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "projeto.salvar",
    description: "Guarda o jogo na biblioteca do motor e devolve o id. Outra IA abre com projeto.abrir. A pessoa joga na biblioteca.",
    inputSchema: { type: "object", properties: { nome: { type: "string" }, id: { type: "string" } } },
    modelo: { nome: "Travessia" },
  },
  {
    name: "projeto.abrir",
    description: "Carrega um projeto salvo pelo id.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    modelo: { id: "travessia" },
  },
  {
    name: "projeto.listar",
    description: "Lista os projetos salvos: id e nome.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "agentes.rodar",
    description: "Manda o pedido ao Grok. Cada agente tem acesso a todas as ferramentas e eles trabalham ao mesmo tempo.",
    inputSchema: {
      type: "object",
      required: ["pedido"],
      properties: {
        pedido: { type: "string" },
        agentes: { type: "array", items: { type: "string" } },
      },
    },
    modelo: { pedido: "Uma fase curta com uma fala e um teste de vitória.", agentes: ["codigo", "design", "mapa", "narrativa", "teste"] },
  },
  {
    name: "jogo.validar",
    description:
      "Confere se o documento está íntegro: título, uma entidade jogador, ids únicos, fases citando entidades que existem, regras com condição entendida e uma vitória possível. Não inicia o jogo.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "jogo.limpar",
    description: "Substitui o documento por uma ficha vazia.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "lote",
    description:
      "Aplica várias ferramentas em ordem. Para na primeira que falhar e devolve o documento até ali. Se entidade.criar repetir um id que já está no jogo aberto, essa peça é atualizada e o lote segue.",
    inputSchema: {
      type: "object",
      required: ["calls"],
      properties: {
        calls: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              arguments: { type: "object" },
            },
            required: ["name"],
          },
        },
      },
    },
    modelo: {
      calls: [
        { name: "jogo.definir", arguments: { titulo: "Sala", genero: "outro", dimensao: "2d", resumo: "Uma sala vazia." } },
        {
          name: "entidade.criar",
          arguments: { id: "jogador", nome: "Jogador", papel: "jogador", x: 40, y: 40, largura: 32, altura: 32, cor: "osso" },
        },
      ],
    },
  },
  {
    name: "plugin.listar",
    description: "Lista os plugins registrados. Um plugin pode acrescentar assets e ferramentas.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "motor.melhorar",
    description: "Roda o checkup do motor (pulo, coyote, pisão, espinho, meta, animação, andares, patrulha, plugin) e aplica os ajustes seguros no perfil e no documento.",
    inputSchema: { type: "object", properties: {} },
    modelo: {},
  },
  {
    name: "assets_list_packs",
    description:
      "Lista packs do catálogo local do SSD, que não entra no repositório. Filtros: categoria (2d, 3d, audio, musica, textura, hdri), tag e licenca (CC0, CC-BY-4.0, dominio-publico). Não copia arquivos.",
    inputSchema: {
      type: "object",
      properties: {
        categoria: { type: "string" },
        tag: { type: "string" },
        licenca: { type: "string" },
        limite: { type: "number" },
      },
    },
    modelo: { categoria: "audio", tag: "magia" },
  },
  {
    name: "assets_search",
    description: "Busca packs do SSD pelo nome, tag, efeito, fonte ou caminho. Não copia arquivos.",
    inputSchema: {
      type: "object",
      required: ["busca"],
      properties: { busca: { type: "string" }, limite: { type: "number" } },
    },
    modelo: { busca: "kenney" },
  },
  {
    name: "assets_request_install",
    description:
      "Abre um pedido pendente para copiar ou ligar um pack em assets/<pack> do projeto. Devolve a licença e o crédito e pede autorização da pessoa. Não instala e não aprova. A IA não pode aprovar.",
    inputSchema: {
      type: "object",
      required: ["pack", "destino"],
      properties: {
        pack: { type: "string", description: "id do pack" },
        destino: { type: "string", description: "pasta do projeto, sem .." },
        modo: { type: "string", enum: ["copiar", "link"] },
      },
    },
    modelo: { pack: "3d/kits_lowpoly_kenney/plataforma", destino: "/caminho/do/projeto", modo: "copiar" },
  },
  {
    name: "assets_install",
    description:
      "Copia ou liga o pack somente se a pessoa já aprovou o pedido em /assets-pedidos ou com npm run assets:pedidos. Sem essa aprovação, não copia nada. Esta ferramenta não aprova o pedido.",
    inputSchema: {
      type: "object",
      required: ["pedido"],
      properties: { pedido: { type: "string", description: "id do pedido já aprovado pela pessoa" } },
    },
    modelo: { pedido: "0123456789abcdef" },
  },
  {
    name: "packs_list",
    description:
      "Lista os packs do manifesto versionado no repositório. Filtro tipo: sprites, sons, musica, 3d, efeitos, ceus. busca olha nome, id e nota. Não baixa e não instala.",
    inputSchema: {
      type: "object",
      properties: {
        tipo: { type: "string", description: "sprites, sons, musica, 3d, efeitos ou ceus" },
        busca: { type: "string" },
        limite: { type: "number" },
      },
    },
    modelo: { tipo: "sprites" },
  },
  {
    name: "install_pack",
    description:
      "Abre um pedido para baixar um pack do manifesto. Mostra destino, tamanho, licença e CREDITOS.md. Não baixa, não extrai e não aprova. A pessoa aprova ou recusa na aba Packs do estúdio. Licença vermelha não pode ser instalada. A IA não aprova.",
    inputSchema: {
      type: "object",
      required: ["pack", "destino"],
      properties: {
        pack: { type: "string", description: "id do pack no manifesto" },
        destino: { type: "string", description: "pasta do projeto, sem .." },
      },
    },
    modelo: { pack: "id-do-pack", destino: "/caminho/do/projeto" },
  },
];

export const TOOL_ALIAS: Record<string, string> = {
  "game.define": "jogo.definir",
  define_game: "jogo.definir",
  "entity.create": "entidade.criar",
  create_entity: "entidade.criar",
  "entity.update": "entidade.atualizar",
  update_entity: "entidade.atualizar",
  "entity.delete": "entidade.remover",
  delete_entity: "entidade.remover",
  "rule.create": "regra.criar",
  create_rule: "regra.criar",
  "rule.delete": "regra.remover",
  delete_rule: "regra.remover",
  "phase.create": "fase.criar",
  create_phase: "fase.criar",
  "phase.use": "fase.usar",
  "piece.set": "peca.mudar",
  "map.define": "mapa.definir",
  "rig.create": "rig.criar",
  "rig.read": "rig.ler",
  "anim.create": "animacao.criar",
  "anim.delete": "animacao.remover",
  "sound.set": "som.definir",
  "panel.create": "painel.criar",
  "line.create": "fala.criar",
  "test.create": "teste.criar",
  "engine.test": "motor.testar",
  "project.save": "projeto.salvar",
  "project.open": "projeto.abrir",
  "project.list": "projeto.listar",
  "agents.run": "agentes.rodar",
  "phase.delete": "fase.remover",
  delete_phase: "fase.remover",
  "game.read": "jogo.ler",
  read_game: "jogo.ler",
  "engine.probe": "motor.provar",
  probe: "motor.provar",
  "asset.list": "asset.listar",
  list_assets: "asset.listar",
  "code.write": "codigo.escrever",
  "code.run": "codigo.rodar",
  "game.validate": "jogo.validar",
  validate_game: "jogo.validar",
  "game.clear": "jogo.limpar",
  clear_game: "jogo.limpar",
  batch: "lote",
};

for (const tool of TOOLS) TOOL_ALIAS[tool.name] = tool.name;
TOOL_ALIAS.playtest = "play_test";
TOOL_ALIAS.list_packs = "packs_list";
TOOL_ALIAS["packs.list"] = "packs_list";
TOOL_ALIAS["pack.install"] = "install_pack";

export function resolveTool(name: string): string {
  const key = name.trim();
  return TOOL_ALIAS[key] ?? TOOL_ALIAS[key.toLowerCase()] ?? key;
}
