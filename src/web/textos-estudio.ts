type Lingua = "pt" | "en";

export type Estudio = {
  idioma: string;
  abas: {
    mesa: string;
    codigo: string;
    previa: string;
    packs: string;
    origem: string;
    sons: string;
  };
  desfazer: string;
  melhorar: string;
  guardar: string;
  biblioteca: string;
  protocolo: string;
  lead: string;
  lado: string;
  direcoes: string;
  volante: string;
  ver3d: string;
  ver2d: string;
  previaDe: string;
  pausa: string;
  continuar: string;
  deNovo: string;
  pular: string;
  pausado: string;
  parar: string;
  rodar: string;
  semProjeto: string;
  previa: string;
  previa3d: string;
  previaVazia: string;
  ajudaItem: string;
  ajudaDirecao: string;
  ajudaLado: string;
  ajudaOito: string;
  ajuda3dAndar: string;
  qualidade: string;
  qualidadeAria: string;
  baixa: string;
  media: string;
  alta: string;
  pixel: string;
  vida: string;
  moedas: string;
  fimCaiu: string;
  fimInimigo: string;
  fimBandeira: string;
  fimEstrela: string;
  fimMeta: string;
  fimTempo: string;
  fimDerrota: string;
  semJogador: string;
  guardarRede: string;
  guardarJogo: string;
  guardarNavegador: string;
  http401: string;
  httpRecusado: string;
  httpServidor: string;
  semResposta: string;
  jsonInvalido: string;
  argsObjeto: string;
  introMesa: string;
  terminal: string;
  contratoDocumento: string;
  contratoCodigo: string;
  contratoMapa: string;
  contratoPeca: string;
  contratoRig: string;
  contratoMelhorar: string;
  pedido: string;
  pedidoInicial: string;
  mesaTitulo: string;
  codigoTitulo: string;
  codigoAria: string;
  entraCena: string;
  usarCena: string;
  rodarCodigo: string;
  notaCodigo: string;
  notaCodigoWeb: string;
  notaEquipeWeb: string;
  conectar: string;
  rodarAgentes: string;
  cadaAgente: string;
  pedidoVazio: string;
  equipeCalada: string;
  equipeFalhou: string;
  avisoNuvem: string;
  semIa: string;
  copiado: string;
  copiarFalhou: string;
  ferramenta: string;
  argumentos: string;
  enviar: string;
  provar: string;
  lote: string;
  copiar: string;
  limpar: string;
  revisao: string;
  detalhe: string;
  seloAviso: string;
  seloErro: string;
  codigoDesligado: string;
  semSaida: string;
  terminalMudo: string;
  trabalhando: string;
  verAria: string;
  codigoAba: string;
  mesaAria: string;
  iniciar: string;
  mover: string;
};

export type Paginas = {
  bibliotecaTitulo: string;
  bibliotecaIntro: string;
  bibliotecaVolta: string;
  bibliotecaVazia: string;
  bibliotecaErro: string;
  jogar: string;
  jogoAusente: string;
  jogoInvalido: string;
  naoEncontrada: string;
  voltarInicio: string;
  irEstudio: string;
  erroTitulo: string;
  erroCorpo: string;
};

export const ESTUDIO: Record<Lingua, Estudio> = {
  pt: {
    idioma: "Idioma",
    abas: { mesa: "Mesa", codigo: "Código", previa: "Prévia", packs: "Packs", origem: "Origem", sons: "Sons" },
    desfazer: "Desfazer",
    melhorar: "Melhorar",
    guardar: "Guardar",
    biblioteca: "Biblioteca",
    protocolo: "Protocolo",
    lead: "Motor de jogos e IA.",
    lado: "De lado",
    direcoes: "8 direções",
    volante: "Volante",
    ver3d: "Ver em 3D",
    ver2d: "Ver em 2D",
    previaDe: "Prévia · {titulo} · {vista}",
    pausa: "Pausa",
    continuar: "Continuar",
    deNovo: "De novo",
    pular: "Pular",
    pausado: "Pausado",
    parar: "Parar",
    rodar: "Rodar",
    semProjeto: "Sem projeto",
    previa: "Prévia",
    previa3d: "Prévia 3D",
    previaVazia: "Prévia vazia. O motor espera um documento.",
    ajudaItem: "F usa o item · ",
    ajudaDirecao: "W acelera · A e D viram",
    ajudaLado: "Manete à esquerda · Pular à direita",
    ajudaOito: "8 direções na manete",
    ajuda3dAndar: "Manete à esquerda para andar",
    qualidade: "Qualidade",
    qualidadeAria: "Qualidade da prévia",
    baixa: "Baixa",
    media: "Média",
    alta: "Alta",
    pixel: "Pixel art",
    vida: "vida",
    moedas: "moedas",
    fimCaiu: "Você caiu. Toque em De novo.",
    fimInimigo: "Um inimigo te pegou. Toque em De novo.",
    fimBandeira: "Você chegou à bandeira!",
    fimEstrela: "Você chegou à estrela!",
    fimMeta: "Você chegou à meta!",
    fimTempo: "O tempo da fase acabou.",
    fimDerrota: "A fase acabou. Toque em De novo.",
    semJogador: "O projeto não tem um jogador.",
    guardarRede: "Não deu para guardar. Confira se o motor está rodando e tente de novo.",
    guardarJogo: "Não deu para guardar o jogo. Tente de novo.",
    guardarNavegador: "Não foi possível guardar neste navegador.",
    http401: "Sem permissão para falar com o motor. Recarregue a página.",
    httpRecusado: "O motor recusou o pedido (código {n}). Recarregue a página.",
    httpServidor: "O servidor teve um problema (código {n}). Recarregue a página.",
    semResposta: "O motor não respondeu. Confira se ele está rodando e tente de novo.",
    jsonInvalido: "Os argumentos não são um JSON válido. Confira vírgulas e aspas.",
    argsObjeto: "Os argumentos precisam ser um objeto { }.",
    introMesa: "Mesa do motor. A IA grava o documento e o código, e a prévia mostra o jogo.",
    terminal: "Terminal do motor. A IA escreve aqui. A prévia mostra o jogo.",
    contratoDocumento: "documento — a ficha que a IA grava",
    contratoCodigo: "código — javascript ou python com tick entram na cena",
    contratoMapa: "mapa — sala em ladrilho",
    contratoPeca: "peca.mudar — um campo, e a leitura volta",
    contratoRig: "rig — ossos no modelo 3D e clipes por estado",
    contratoMelhorar: "motor.melhorar — revisão do pulo, da animação e da patrulha",
    pedido: "Pedido para a equipe",
    pedidoInicial: "Uma fase curta, com chão, meta e uma fala.",
    mesaTitulo: "Mesa",
    codigoTitulo: "Código",
    codigoAria: "Código",
    entraCena: "Esta é a usada na cena",
    usarCena: "Usar na cena",
    rodarCodigo: "Rodar código",
    notaCodigo: "JavaScript, Python ou C++ com tick movem a cena. Guardar coloca o jogo na biblioteca e abre no motor.",
    notaCodigoWeb: " Neste endereço o terminal do servidor fica desligado. A prévia segue no navegador.",
    notaEquipeWeb: "Neste endereço a equipe não chama um servidor de IA.",
    conectar: "Conecte ChatGPT, Claude ou Grok",
    rodarAgentes: "Rodar agentes",
    cadaAgente: "Cada agente tem o motor inteiro. A função só diz por onde começa.",
    pedidoVazio: "Escreva o pedido e deixe ao menos um agente ligado.",
    equipeCalada: "A equipe não respondeu.",
    equipeFalhou: "A IA conectada não respondeu. Tente de novo ou use o Ajuste fino.",
    avisoNuvem:
      "Este botão envia o seu pedido e um resumo do seu jogo (até 1.200 caracteres) para a IA conectada, na nuvem. A sua chave fica neste computador. O Ajuste fino roda no seu computador.",
    semIa: "Nenhuma IA está conectada. Conecte uma em Conectar, ou use o Ajuste fino.",
    copiado: "Documento copiado.",
    copiarFalhou: "Não foi possível copiar.",
    ferramenta: "Ferramenta",
    argumentos: "Argumentos (JSON)",
    enviar: "Enviar",
    provar: "Provar",
    lote: "Lote {label}",
    copiar: "Copiar",
    limpar: "Limpar",
    revisao: "revisão",
    detalhe: "Detalhe técnico",
    seloAviso: "Atenção",
    seloErro: "Erro",
    codigoDesligado: "Neste endereço o terminal fica desligado. A prévia segue no navegador.",
    semSaida: "Sem saída.",
    terminalMudo: "O motor não respondeu. Confira se ele está rodando e tente de novo.",
    trabalhando: "trabalhando",
    verAria: "Prévia",
    codigoAba: "Código",
    mesaAria: "Mesa",
    iniciar: "Iniciar",
    mover: "Mover",
  },
  en: {
    idioma: "Language",
    abas: { mesa: "Desk", codigo: "Code", previa: "Preview", packs: "Packs", origem: "Origin", sons: "Sounds" },
    desfazer: "Undo",
    melhorar: "Improve",
    guardar: "Save",
    biblioteca: "Library",
    protocolo: "Protocol",
    lead: "Game and AI engine.",
    lado: "Side view",
    direcoes: "8 directions",
    volante: "Steering",
    ver3d: "View in 3D",
    ver2d: "View in 2D",
    previaDe: "Preview · {titulo} · {vista}",
    pausa: "Pause",
    continuar: "Resume",
    deNovo: "Restart",
    pular: "Jump",
    pausado: "Paused",
    parar: "Stop",
    rodar: "Run",
    semProjeto: "No project",
    previa: "Preview",
    previa3d: "3D preview",
    previaVazia: "Empty preview. The engine is waiting for a document.",
    ajudaItem: "F uses the item · ",
    ajudaDirecao: "W accelerates · A and D turn",
    ajudaLado: "Stick on the left · Jump on the right",
    ajudaOito: "8 directions on the stick",
    ajuda3dAndar: "Stick on the left to walk",
    qualidade: "Quality",
    qualidadeAria: "Preview quality",
    baixa: "Low",
    media: "Medium",
    alta: "High",
    pixel: "Pixel art",
    vida: "lives",
    moedas: "coins",
    fimCaiu: "You fell. Tap Restart.",
    fimInimigo: "An enemy got you. Tap Restart.",
    fimBandeira: "You reached the flag!",
    fimEstrela: "You reached the star!",
    fimMeta: "You reached the goal!",
    fimTempo: "Stage time ran out.",
    fimDerrota: "The stage ended. Tap Restart.",
    semJogador: "This project has no player.",
    guardarRede: "Couldn't save. Check that the engine is running and try again.",
    guardarJogo: "Couldn't save the game. Try again.",
    guardarNavegador: "Couldn't save in this browser.",
    http401: "Not allowed to reach the engine. Reload the page.",
    httpRecusado: "The engine refused the request (code {n}). Reload the page.",
    httpServidor: "The server had a problem (code {n}). Reload the page.",
    semResposta: "The engine did not answer. Check that it is running and try again.",
    jsonInvalido: "The arguments are not valid JSON. Check commas and quotes.",
    argsObjeto: "The arguments must be an object { }.",
    introMesa: "Engine desk. The AI writes the document and the code, and the preview shows the game.",
    terminal: "Engine terminal. The AI writes here. The preview shows the game.",
    contratoDocumento: "document — the sheet the AI writes",
    contratoCodigo: "code — javascript or python with tick joins the scene",
    contratoMapa: "map — a room of tiles",
    contratoPeca: "peca.mudar — one field, then the readout comes back",
    contratoRig: "rig — bones on the 3D model and clips per state",
    contratoMelhorar: "motor.melhorar — a check of the jump, the animation and the patrol",
    pedido: "Request for the team",
    pedidoInicial: "A short stage, with a floor, a goal and a line of dialogue.",
    mesaTitulo: "Desk",
    codigoTitulo: "Code",
    codigoAria: "Code",
    entraCena: "This is the one used in the scene",
    usarCena: "Use in the scene",
    rodarCodigo: "Run code",
    notaCodigo: "JavaScript, Python or C++ with tick moves the scene. Save puts the game in the library and opens it in the engine.",
    notaCodigoWeb: " At this address the server terminal is off. The preview keeps running in the browser.",
    notaEquipeWeb: "At this address the team does not call an AI server.",
    conectar: "Connect ChatGPT, Claude or Grok",
    rodarAgentes: "Run agents",
    cadaAgente: "Each agent has the whole engine. The role only says where it starts.",
    pedidoVazio: "Write the request and leave at least one agent on.",
    equipeCalada: "The team did not answer.",
    equipeFalhou: "The connected AI didn't respond. Try again or use Fine tuning.",
    avisoNuvem:
      "This button sends your request and a summary of your game (up to 1,200 characters) to the connected AI, in the cloud. Your key stays on this computer. Fine tuning runs on your computer.",
    semIa: "No AI is connected. Connect one in Connect, or use Fine tuning.",
    copiado: "Document copied.",
    copiarFalhou: "Couldn't copy.",
    ferramenta: "Tool",
    argumentos: "Arguments (JSON)",
    enviar: "Send",
    provar: "Test",
    lote: "Batch {label}",
    copiar: "Copy",
    limpar: "Clear",
    revisao: "check",
    detalhe: "Technical details",
    seloAviso: "Heads up",
    seloErro: "Error",
    codigoDesligado: "At this address the terminal is off. The preview keeps running in the browser.",
    semSaida: "No output.",
    terminalMudo: "The engine did not answer. Check that it is running and try again.",
    trabalhando: "working",
    verAria: "Preview",
    codigoAba: "Code",
    mesaAria: "Desk",
    iniciar: "Start",
    mover: "Move",
  },
};

export const PAGINAS: Record<Lingua, Paginas> = {
  pt: {
    bibliotecaTitulo: "Biblioteca",
    bibliotecaIntro: "Escolha um jogo para jogar em tela cheia.",
    bibliotecaVolta: "Mesa",
    bibliotecaVazia: "Nenhum jogo ainda. Grave um na mesa.",
    bibliotecaErro: "A biblioteca não respondeu.",
    jogar: "Jogar",
    jogoAusente: "Este jogo não está na biblioteca. Volte à Biblioteca e escolha outro.",
    jogoInvalido: "O arquivo deste jogo não pôde ser lido. Volte à Biblioteca e escolha outro.",
    naoEncontrada: "Página não encontrada",
    voltarInicio: "Voltar ao início",
    irEstudio: "Ir ao estúdio",
    erroTitulo: "Algo deu errado",
    erroCorpo: "Aconteceu um erro inesperado. Recarregue a página.",
  },
  en: {
    bibliotecaTitulo: "Library",
    bibliotecaIntro: "Pick a game to play full screen.",
    bibliotecaVolta: "Desk",
    bibliotecaVazia: "No games yet. Save one from the desk.",
    bibliotecaErro: "The library did not answer.",
    jogar: "Play",
    jogoAusente: "This game is not in the library. Go back to the Library and pick another one.",
    jogoInvalido: "This game's file could not be read. Go back to the Library and pick another one.",
    naoEncontrada: "Page not found",
    voltarInicio: "Back to home",
    irEstudio: "Go to the studio",
    erroTitulo: "Something went wrong",
    erroCorpo: "An unexpected error occurred. Try reloading the page.",
  },
};

/** Frases da equipe que a tela e as rotas montam a partir do código de erro. */
export const TEXTOS_EQUIPE = {
  pt: {
    pedidoAusente: "Escreva o pedido para a equipe.",
    agentesAusentes: "Escolha pelo menos um agente.",
    jsonPedido: "O pedido não é um JSON válido.",
    documentoInvalido: "O documento não é válido.",
    leituraIa: "Não deu para saber se há uma IA conectada.",
    agentesRodar: "Manda o pedido à IA conectada. Cada agente tem acesso a todas as ferramentas e eles trabalham ao mesmo tempo.",
  },
  en: {
    pedidoAusente: "Write the request for the team.",
    agentesAusentes: "Choose at least one agent.",
    jsonPedido: "The request is not valid JSON.",
    documentoInvalido: "The document is not valid.",
    leituraIa: "Couldn't tell whether an AI is connected.",
    agentesRodar: "Sends the request to the connected AI. Each agent can use every tool, and they work at the same time.",
  },
} as const;

export type LinguaEquipe = keyof typeof TEXTOS_EQUIPE;
