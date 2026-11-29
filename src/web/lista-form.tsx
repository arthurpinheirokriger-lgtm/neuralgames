import { useId, useState, type FormEvent } from "react";
import { TEXTOS, type Lingua } from "./textos";

export function ListaForm({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  const campo = useId();
  const aviso = useId();
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"vazio" | "erro" | "ok">("vazio");

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    setEstado(valido ? "ok" : "erro");
  }

  return (
    <form className="form-waitlist" onSubmit={enviar} noValidate>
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
          aria-invalid={estado === "erro"}
          aria-describedby={estado === "vazio" ? undefined : aviso}
          onChange={(evento) => {
            setEmail(evento.target.value);
            if (estado !== "vazio") setEstado("vazio");
          }}
        />
      </div>
      <button className="btn btn--primary form-waitlist__submit" type="submit">
        {t.cta}
      </button>
      {estado === "erro" ? (
        <p id={aviso} className="form-waitlist__error" role="alert">
          {t.emailErro}
        </p>
      ) : null}
      {estado === "ok" ? (
        <p id={aviso} className="form-waitlist__ok" role="status">
          {t.emailOk}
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
