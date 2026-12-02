export type Lingua = "pt" | "en";
export type Pagina = "inicio" | "jogos" | "conectar" | "lista";

export type Passo = { titulo: string; texto: string };

export type Textos = {
  selo: string;
  h1: string;
  sub: string;
  como: string;
  passos: Passo[];
  controle: string;
  itens: string[];
  cta: string;
  nota: string;
  baixar: string;
  rodape: string;
  nav: { inicio: string; jogos: string; conectar: string; lista: string; pular: string };
  neurals: string;
  disponivel: string;
  emBreve: string;
  verBiblioteca: string;
  jogosTitulo: string;
  jogosApoio: string;
  biblioteca: string;
  jogar: string;
  pausar: string;
  jogarNavegador: string;
  exemplo: string;
  previa: string;
  conectarIas: string;
  conectarLinha: string;
  email: string;
  emailErro: string;
  emailOk: string;
  emailFechada: string;
  emailLimite: string;
  emailFalha: string;
  sair: string;
  lgpd: string;
  temaClaro: string;
  temaEscuro: string;
  conectarIntro: string;
  endereco: string;
  preReq: string;
  escolha: string;
  notaHonesta: string;
  passosIa: string[];
  sons: {
    aba: string;
    titulo: string;
    intro: string;
    ouvir: string;
    escolher: string;
    fechar: string;
    confirmar: string;
    generico: string;
    sem: string;
    escolhido: string;
    atual: string;
    vazio: string;
    erro: string;
    publico: string;
    padrao: string;
    teclas: string;
    idioma: string;
    credito: string;
    creditoFalha: string;
    verde: string;
    amarela: string;
    eventos: Record<"pulo" | "passo" | "moeda" | "vitoria" | "derrota", string>;
  };
  ajuste: {
    titulo: string;
    intro: string;
    grupos: Record<"personagem" | "inimigos" | "fase", string>;
    campos: Record<"alturaPulo" | "gravidade" | "velocidade" | "velocidadeInimigo" | "danoToque" | "vidas" | "tempoFase", string>;
    frases: Record<"alturaPulo" | "gravidade" | "velocidade" | "velocidadeInimigo" | "danoToque" | "vidas" | "tempoFase", string>;
    menos: string;
    mais: string;
    salvar: string;
    voltar: string;
    desfazer: string;
    atalho: string;
    nenhum: string;
    contagemUm: string;
    contagem: string;
    desdeUm: string;
    desde: string;
    voltouUm: string;
    voltou: string;
    e: string;
    teclas: string;
    idioma: string;
    semLimite: string;
    normal: string;
    normalMais: string;
    normalMenos: string;
    lenta: string;
    media: string;
    rapida: string;
    coracao: string;
    coracoes: string;
    semDano: string;
    blocos: string;
    porSegundo: string;
    segundos: string;
    inimigoValor: string;
    arco: string;
    danoNota: string;
    notaLado: string;
  };
};

export const TEXTOS: Record<Lingua, Textos> = {
  pt: {
    selo: "Em construção · lista de espera",
    h1: "Um estúdio onde as IAs trabalham juntas.",
    sub: "No NeuralEngine, várias IAs dividem o mesmo projeto e usam ferramentas prontas. Você acompanha e aprova cada passo.",
    como: "Como vai funcionar",
    passos: [
      {
        titulo: "Escolha as IAs.",
        texto: "Use os modelos locais do LocalNeuron ou conecte as IAs que você já usa, com a sua própria conta.",
      },
      {
        titulo: "Ligue pacotes de ferramentas.",
        texto: "O primeiro é o NeuralGames, para criar jogos 2D e 3D. Depois vêm pacotes de assets, som e site.",
      },
      {
        titulo: "Deixe os chats conversarem.",
        texto: "Um chat coordena e divide o trabalho, e os outros executam.",
      },
      {
        titulo: "Crie bots.",
        texto: "Cada bot tem uma IA, as ferramentas que você der a ele, instruções e horários.",
      },
    ],
    controle: "Você no controle",
    itens: [
      "Ação que grava, apaga, publica ou gasta pede a sua confirmação.",
      "Cada bot só usa as ferramentas que recebeu.",
      "Cada chamada de ferramenta fica registrada.",
      "No modo local, roda no seu computador, sem conta e sem mandar isso para a nuvem.",
    ],
    cta: "Entre na lista de espera",
    nota: "o NeuralGames é a primeira parte do NeuralEngine",
    baixar: "Baixar · em breve",
    rodape: "NeuralEngine é um projeto do LocalNeuron. Todos os direitos reservados.",
    nav: {
      inicio: "Início",
      jogos: "NeuralGames",
      conectar: "Conectar",
      lista: "Lista de espera",
      pular: "Pular para o conteúdo",
    },
    neurals: "Neurals",
    disponivel: "Disponível",
    emBreve: "em breve",
    verBiblioteca: "Ver biblioteca",
    jogosTitulo: "NeuralGames",
    jogosApoio: "O primeiro é o NeuralGames, para criar jogos 2D e 3D.",
    biblioteca: "Biblioteca de jogos",
    jogar: "Jogar",
    pausar: "Pausar",
    jogarNavegador: "Jogar no navegador",
    exemplo: "Exemplo",
    previa: "prévia no navegador",
    conectarIas: "Conectar as IAs",
    conectarLinha: "Conectar as IAs: ChatGPT, Claude ou Grok no motor que roda no seu PC.",
    email: "E-mail",
    emailErro: "Informe um e-mail válido.",
    emailOk: "E-mail anotado.",
    emailFechada: "A lista ainda não está aberta.",
    emailLimite: "Muitos pedidos agora. Tente de novo mais tarde.",
    emailFalha: "Não foi possível anotar o e-mail.",
    sair: "Sair da lista",
    lgpd: "O e-mail fica na tabela neuralgames_waitlist, no Supabase, sem leitura pública. Para sair, marque sair da lista e envie o mesmo e-mail. O pedido fica em neuralgames_waitlist_saida, e quem administra o projeto apaga a linha.",
    temaClaro: "Claro",
    temaEscuro: "Escuro",
    conectarIntro:
      "O motor roda no seu computador. No mesmo computador, o endereço MCP local é http://127.0.0.1:8080/api/mcp.",
    endereco: "http://127.0.0.1:8080/api/mcp",
    preReq: "O motor precisa estar rodando no seu computador.",
    escolha: "Escolha a IA",
    notaHonesta:
      "No mesmo computador, o endereço local serve clientes como Claude Desktop, Cursor, Claude Code, Codex e Grok CLI. O ChatGPT no modo desenvolvedor, o Claude.ai e o Grok na web não enxergam o localhost. O endereço remoto com OAuth é a fase 5 e ainda não está no ar.",
    passosIa: ["Rode o motor no seu PC.", "Copie o endereço MCP local.", "No app da IA, adicione esse servidor MCP."],
    sons: {
      aba: "Sons",
      titulo: "Sons",
      intro: "Escolha o som de cada evento. Nada toca sozinho.",
      ouvir: "Ouvir",
      escolher: "Escolher",
      fechar: "Fechar",
      confirmar: "Usar este som",
      generico: "Som genérico",
      sem: "Sem som",
      escolhido: "Escolhido",
      atual: "Som atual",
      vazio: "Nenhum som instalado com licença verde ou amarela.",
      erro: "Não foi possível ler os sons instalados.",
      publico: "Neste endereço a instalação fica desligada. Os eventos seguem com o som genérico.",
      padrao: "Usar o som genérico",
      teclas: "Setas escolhem, espaço ouve, Enter confirma, Esc fecha.",
      idioma: "Idioma",
      credito: "O crédito foi anotado.",
      creditoFalha: "Não foi possível anotar o crédito. A escolha não mudou.",
      verde: "CC0",
      amarela: "Crédito obrigatório",
      eventos: {
        pulo: "Pulo",
        passo: "Passo",
        moeda: "Moeda",
        vitoria: "Vitória",
        derrota: "Derrota",
      },
    },
    ajuste: {
      titulo: "Ajuste fino",
      intro: "Mexa e sinta na hora. Sem pedido à IA, sem espera.",
      grupos: { personagem: "Personagem", inimigos: "Inimigos", fase: "Fase" },
      campos: {
        alturaPulo: "Altura do pulo",
        gravidade: "Gravidade",
        velocidade: "Velocidade",
        velocidadeInimigo: "Velocidade",
        danoToque: "Dano por toque",
        vidas: "Vidas",
        tempoFase: "Tempo da fase",
      },
      frases: {
        alturaPulo: "Altura do pulo",
        gravidade: "Gravidade",
        velocidade: "Velocidade",
        velocidadeInimigo: "Velocidade dos inimigos",
        danoToque: "Dano por toque",
        vidas: "Vidas",
        tempoFase: "Tempo da fase",
      },
      menos: "Diminuir",
      mais: "Aumentar",
      salvar: "Salvar como padrão",
      voltar: "Voltar ao que a IA fez",
      desfazer: "Desfazer",
      atalho: "Ctrl+Z",
      nenhum: "Nenhum ajuste por salvar",
      contagemUm: "1 ajuste não salvo",
      contagem: "{n} ajustes não salvos",
      desdeUm: "{lista} mudou desde o que a IA fez.",
      desde: "{lista} mudaram desde o que a IA fez.",
      voltouUm: "{lista} voltou ao que a IA fez e ainda não foi salvo.",
      voltou: "{lista} voltaram ao que a IA fez e ainda não foram salvos.",
      e: "e",
      teclas: "Tab muda de controle. Setas ajustam. Shift aumenta o passo. R volta ao valor da IA.",
      idioma: "Idioma",
      semLimite: "sem limite",
      normal: "normal",
      normalMais: "normal +{n}%",
      normalMenos: "normal −{n}%",
      lenta: "lenta",
      media: "média",
      rapida: "rápida",
      coracao: "{n} coração",
      coracoes: "{n} corações",
      semDano: "sem dano",
      blocos: "{n} blocos",
      porSegundo: "{n} blocos/s",
      segundos: "{n} s",
      inimigoValor: "{qual} → {n}/s",
      arco: "altura do pulo: {n} blocos",
      danoNota: "No jogo visto de lado, encostar no inimigo ainda encerra a fase.",
      notaLado: "Altura e gravidade valem no jogo de lado.",
    },
  },
  en: {
    selo: "In progress · waitlist",
    h1: "A studio where AIs work together.",
    sub: "In NeuralEngine, several AIs share one project and use ready-made tools. You follow along and approve each step.",
    como: "How it will work",
    passos: [
      {
        titulo: "Pick your AIs.",
        texto: "Use LocalNeuron's local models or connect the AIs you already use, with your own account.",
      },
      {
        titulo: "Turn on tool packs.",
        texto: "The first is NeuralGames, for building 2D and 3D games. Packs for assets, sound and sites come next.",
      },
      {
        titulo: "Let the chats talk.",
        texto: "One chat coordinates and splits the work, the others carry it out.",
      },
      {
        titulo: "Build bots.",
        texto: "Each bot gets an AI, the tools you give it, instructions and a schedule.",
      },
    ],
    controle: "You stay in control",
    itens: [
      "Anything that saves, deletes, publishes or spends asks for your confirmation.",
      "Each bot only uses the tools it was given.",
      "Every tool call is logged.",
      "In local mode it runs on your computer, with no account and without sending this to the cloud.",
    ],
    cta: "Join the waitlist",
    nota: "NeuralGames is the first part of NeuralEngine",
    baixar: "Download · coming soon",
    rodape: "NeuralEngine is a LocalNeuron project. All rights reserved.",
    nav: {
      inicio: "Home",
      jogos: "NeuralGames",
      conectar: "Connect",
      lista: "Waitlist",
      pular: "Skip to content",
    },
    neurals: "Neurals",
    disponivel: "Available",
    emBreve: "coming soon",
    verBiblioteca: "See library",
    jogosTitulo: "NeuralGames",
    jogosApoio: "The first is NeuralGames, for building 2D and 3D games.",
    biblioteca: "Game library",
    jogar: "Play",
    pausar: "Pause",
    jogarNavegador: "Play in the browser",
    exemplo: "Example",
    previa: "in-browser preview",
    conectarIas: "Connect your AIs",
    conectarLinha: "Connect your AIs: ChatGPT, Claude or Grok to the engine running on your PC.",
    email: "Email",
    emailErro: "Enter a valid email.",
    emailOk: "Email noted.",
    emailFechada: "The waitlist is not open yet.",
    emailLimite: "Too many requests right now. Try again later.",
    emailFalha: "The email could not be saved.",
    sair: "Leave the list",
    lgpd: "The email stays in the neuralgames_waitlist table on Supabase, with no public read. To leave, check leave the list and send the same email. The request stays in neuralgames_waitlist_saida, and the person who runs the project deletes the row.",
    temaClaro: "Light",
    temaEscuro: "Dark",
    conectarIntro: "The engine runs on your computer. On that same computer, the local MCP address is http://127.0.0.1:8080/api/mcp.",
    endereco: "http://127.0.0.1:8080/api/mcp",
    preReq: "The engine has to be running on your computer.",
    escolha: "Pick an AI",
    notaHonesta:
      "On the same computer, the local address serves clients such as Claude Desktop, Cursor, Claude Code, Codex and Grok CLI. ChatGPT in developer mode, Claude.ai and Grok on the web cannot see localhost. The remote address with OAuth is phase 5 and is not live.",
    passosIa: ["Run the engine on your PC.", "Copy the local MCP address.", "In the AI app, add that MCP server."],
    sons: {
      aba: "Sounds",
      titulo: "Sounds",
      intro: "Pick a sound for each event. Nothing plays on its own.",
      ouvir: "Listen",
      escolher: "Choose",
      fechar: "Close",
      confirmar: "Use this sound",
      generico: "Generic sound",
      sem: "No sound",
      escolhido: "Chosen",
      atual: "Current sound",
      vazio: "No installed sound with a green or yellow license.",
      erro: "The installed sounds could not be read.",
      publico: "Installation is off at this address. Events keep the generic sound.",
      padrao: "Use the generic sound",
      teclas: "Arrows choose, space listens, Enter confirms, Esc closes.",
      idioma: "Language",
      credito: "The credit was recorded.",
      creditoFalha: "The credit could not be recorded. The choice did not change.",
      verde: "CC0",
      amarela: "Credit required",
      eventos: {
        pulo: "Jump",
        passo: "Footstep",
        moeda: "Coin",
        vitoria: "Victory",
        derrota: "Defeat",
      },
    },
    ajuste: {
      titulo: "Fine tuning",
      intro: "Move a control and feel it at once. No request to the AI, no waiting.",
      grupos: { personagem: "Character", inimigos: "Enemies", fase: "Stage" },
      campos: {
        alturaPulo: "Jump height",
        gravidade: "Gravity",
        velocidade: "Speed",
        velocidadeInimigo: "Speed",
        danoToque: "Touch damage",
        vidas: "Lives",
        tempoFase: "Stage time",
      },
      frases: {
        alturaPulo: "Jump height",
        gravidade: "Gravity",
        velocidade: "Speed",
        velocidadeInimigo: "Enemy speed",
        danoToque: "Touch damage",
        vidas: "Lives",
        tempoFase: "Stage time",
      },
      menos: "Decrease",
      mais: "Increase",
      salvar: "Save as default",
      voltar: "Back to what the AI did",
      desfazer: "Undo",
      atalho: "Ctrl+Z",
      nenhum: "No adjustments to save",
      contagemUm: "1 unsaved adjustment",
      contagem: "{n} unsaved adjustments",
      desdeUm: "{lista} changed from what the AI did.",
      desde: "{lista} changed from what the AI did.",
      voltouUm: "{lista} is back to what the AI did and is not saved yet.",
      voltou: "{lista} are back to what the AI did and are not saved yet.",
      e: "and",
      teclas: "Tab moves between controls. Arrows adjust. Shift takes a larger step. R restores the AI value.",
      idioma: "Language",
      semLimite: "no limit",
      normal: "normal",
      normalMais: "normal +{n}%",
      normalMenos: "normal −{n}%",
      lenta: "slow",
      media: "medium",
      rapida: "fast",
      coracao: "{n} heart",
      coracoes: "{n} hearts",
      semDano: "no damage",
      blocos: "{n} blocks",
      porSegundo: "{n} blocks/s",
      segundos: "{n} s",
      inimigoValor: "{qual} → {n}/s",
      arco: "jump height: {n} blocks",
      danoNota: "In a side view, touching an enemy still ends the stage.",
      notaLado: "Height and gravity apply in the side view.",
    },
  },
};

export function caminho(lingua: Lingua, pagina: Pagina): string {
  if (lingua === "pt") {
    if (pagina === "inicio") return "/";
    if (pagina === "jogos") return "/neuralgames";
    if (pagina === "conectar") return "/conectar";
    return "/lista";
  }
  if (pagina === "inicio") return "/en";
  if (pagina === "jogos") return "/en/neuralgames";
  if (pagina === "conectar") return "/en/connect";
  return "/en/waitlist";
}
