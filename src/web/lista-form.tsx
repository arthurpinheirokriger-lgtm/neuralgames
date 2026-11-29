import { useEffect, useId, useState, type FormEvent } from "react";
import { TEXTOS, type Lingua } from "./textos";

type Estado = "carregando" | "fechada" | "vazio" | "erro" | "limite" | "falha" | "ok";

export function ListaForm({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  const campo = useId();
  const aviso = useId();
  const pote = useId();
  const [email, setEmail] = useState("");
  const [sair, setSair] = useState(false);
  const [empresa, setEmpresa] = useState("");
  const [estado, setEstado] = useState<Estado>("carregando");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch("/api/lista", { headers: { accept: "application/json" } })
      .then(async (resposta) => {
        const data = (await resposta.json()) as { aberto?: boolean };
        if (!vivo) return;
        setEstado(data.aberto ? "vazio" : "fechada");
      })
      .catch(() => {
        if (vivo) setEstado("fechada");
      });
    return () => {
      vivo = false;
    };
  }, []);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (estado === "fechada" || estado === "carregando" || enviando) return;
    setEnviando(true);
    try {
      const resposta = await fetch("/api/lista", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          email,
          lang: lingua === "en" ? "en" : "pt-BR",
          sair,
          empresa,
        }),
      });
      const data = (await resposta.json()) as { ok?: boolean; aberto?: boolean; erro?: string };
      if (data.aberto === false) {
        setEstado("fechada");
        return;
      }
      if (resposta.status === 429 || data.erro === "limite") {
        setEstado("limite");
        return;
      }
      if (data.erro === "invalido") {
        setEstado("erro");
        return;
      }
      if (data.ok) {
        setEstado("ok");
        return;
      }
      setEstado("falha");
    } catch {
      setEstado("falha");
    } finally {
      setEnviando(false);
    }
  }

  const fechada = estado === "fechada" || estado === "carregando";
  const mensagem =
    estado === "fechada"
      ? t.emailFechada
      : estado === "erro"
        ? t.emailErro
        : estado === "limite"
          ? t.emailLimite
          : estado === "falha"
            ? t.emailFalha
            : estado === "ok"
              ? t.emailOk
              : "";

  return (
    <form className="form-waitlist" method="post" action="/api/lista" onSubmit={(evento) => void enviar(evento)} noValidate>
      <div className="form-waitlist__field">
        <label className="form-waitlist__label" htmlFor={campo}>
          {t.email}
        </label>
        <input
          id={campo}
          className="form-waitlist__input"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          disabled={fechada || enviando}
          aria-invalid={estado === "erro"}
          aria-describedby={mensagem ? aviso : undefined}
          onChange={(evento) => {
            setEmail(evento.target.value);
            if (estado === "erro" || estado === "ok" || estado === "falha") setEstado("vazio");
          }}
        />
      </div>
      <label className="hp" htmlFor={pote} aria-hidden="true">
        Empresa
        <input id={pote} name="empresa" type="text" tabIndex={-1} autoComplete="off" value={empresa} onChange={(evento) => setEmpresa(evento.target.value)} />
      </label>
      <label className="form-waitlist__sair">
        <input type="checkbox" name="sair" value="1" checked={sair} disabled={fechada} onChange={(evento) => setSair(evento.target.checked)} />
        {t.sair}
      </label>
      <button className="btn btn--primary form-waitlist__submit" type="submit" disabled={fechada || enviando}>
        {t.cta}
      </button>
      <p className="form-waitlist__lgpd">{t.lgpd}</p>
      {mensagem ? (
        <p id={aviso} className={estado === "ok" ? "form-waitlist__ok" : "form-waitlist__error"} role={estado === "ok" ? "status" : "alert"}>
          {mensagem}
        </p>
      ) : null}
    </form>
  );
}

export function BlocoLista({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  return (
    <section className="site-section" aria-labelledby="lista-titulo">
      <div className="wrap">
        <h2 id="lista-titulo">{t.cta}</h2>
        <p>{t.nota}</p>
        <ListaForm lingua={lingua} />
      </div>
    </section>
  );
}
