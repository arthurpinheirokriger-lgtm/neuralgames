export type Lingua = "pt" | "en";

export type Passo = { titulo: string; texto: string };
export type Bloco = { titulo: string; passos: string[] };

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
  breve: string;
  estudio: string;
  rodape: string;
  nav: { estudio: string; biblioteca: string; conectar: string; idioma: string };
  conectar: { titulo: string; intro: string; blocos: Bloco[] };
};

export const LISTA_ESPERA = "https://localneuron.ai/neuralgames.html";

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
    nota: "O NeuralGames é a primeira parte do NeuralEngine.",
    baixar: "Baixar",
    breve: "Em breve",
    estudio: "Abrir o estúdio",
    rodape: "NeuralEngine é um projeto do LocalNeuron. Todos os direitos reservados.",
    nav: {
      estudio: "Estúdio",
      biblioteca: "Biblioteca",
      conectar: "Conectar",
      idioma: "Idioma",
    },
    conectar: {
      titulo: "Conectar ChatGPT, Claude ou Grok",
      intro:
        "O motor roda no seu computador. ChatGPT, Claude e Grok chamam as ferramentas por MCP. O token fica na variável NEURALGAMES_MCP_TOKEN, no ambiente do motor. Esta página não pede e não guarda token.",
      blocos: [
        {
          titulo: "No seu computador",
          passos: [
            "Deixe o NeuralGames no ar. O endereço é http://127.0.0.1:8080/api/mcp.",
            "Defina NEURALGAMES_MCP_TOKEN com um valor só seu. Sem ele, /api/mcp responde 401.",
            "O cliente manda o cabeçalho Authorization: Bearer e Content-Type: application/json.",
            "A execução de código no endereço público fica desligada. No computador, ela só liga com NEURALGAMES_EXEC_ENABLED=true.",
          ],
        },
        {
          titulo: "ChatGPT",
          passos: [
            "No modo desenvolvedor, crie um conector MCP.",
            "O ChatGPT na nuvem não alcança 127.0.0.1. Nesta etapa não há servidor remoto: o cliente precisa rodar no mesmo computador.",
            "A URL é http://127.0.0.1:8080/api/mcp. A autenticação é o Bearer do ambiente.",
          ],
        },
        {
          titulo: "Claude",
          passos: [
            "No Claude Desktop, abra a configuração de MCP.",
            "Aponte o servidor para http://127.0.0.1:8080/api/mcp e envie Authorization: Bearer com o token do ambiente.",
            "O Claude na web não vê o seu computador. Vale a mesma regra.",
          ],
        },
        {
          titulo: "Grok",
          passos: [
            "No cliente local, aponte o MCP para http://127.0.0.1:8080/api/mcp.",
            "Use o mesmo Bearer. Não cole o token num site.",
            "O Grok na web não alcança 127.0.0.1 nesta etapa.",
          ],
        },
        {
          titulo: "Conferir",
          passos: [
            "Um POST em /api/mcp com o método initialize e o Bearer devolve o nome neuralgames-mcp. Sem o Bearer, a resposta é 401.",
          ],
        },
      ],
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
    nota: "NeuralGames is the first part of NeuralEngine.",
    baixar: "Download",
    breve: "Coming soon",
    estudio: "Open the studio",
    rodape: "NeuralEngine is a LocalNeuron project. All rights reserved.",
    nav: {
      estudio: "Studio",
      biblioteca: "Library",
      conectar: "Connect",
      idioma: "Language",
    },
    conectar: {
      titulo: "Connect ChatGPT, Claude or Grok",
      intro:
        "The engine runs on your computer. ChatGPT, Claude and Grok call the tools over MCP. The token stays in NEURALGAMES_MCP_TOKEN, in the engine environment. This page does not ask for a token and does not store one.",
      blocos: [
        {
          titulo: "On your computer",
          passos: [
            "Leave NeuralGames running. The address is http://127.0.0.1:8080/api/mcp.",
            "Set NEURALGAMES_MCP_TOKEN to a value only you know. Without it, /api/mcp answers 401.",
            "The client sends Authorization: Bearer and Content-Type: application/json.",
            "Code execution on the public address stays off. On your computer it turns on only with NEURALGAMES_EXEC_ENABLED=true.",
          ],
        },
        {
          titulo: "ChatGPT",
          passos: [
            "In developer mode, create an MCP connector.",
            "ChatGPT in the cloud cannot reach 127.0.0.1. There is no remote server at this stage: the client has to run on the same computer.",
            "The URL is http://127.0.0.1:8080/api/mcp. Authentication is the Bearer from the environment.",
          ],
        },
        {
          titulo: "Claude",
          passos: [
            "In Claude Desktop, open the MCP configuration.",
            "Point the server at http://127.0.0.1:8080/api/mcp and send Authorization: Bearer with the token from the environment.",
            "Claude on the web cannot see your computer. The same rule applies.",
          ],
        },
        {
          titulo: "Grok",
          passos: [
            "In the local client, point MCP at http://127.0.0.1:8080/api/mcp.",
            "Use the same Bearer. Do not paste the token into a website.",
            "Grok on the web cannot reach 127.0.0.1 at this stage.",
          ],
        },
        {
          titulo: "Check",
          passos: [
            "A POST to /api/mcp with the initialize method and the Bearer returns the name neuralgames-mcp. Without the Bearer, the answer is 401.",
          ],
        },
      ],
    },
  },
};
