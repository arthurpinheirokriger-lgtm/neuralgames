import { ListaForm } from "./lista-form";
import { Moldura } from "./moldura";
import { TEXTOS, type Lingua } from "./textos";

export function PaginaLista({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  return (
    <Moldura lingua={lingua} pagina="lista">
      <section className="hero">
        <div className="wrap">
          <p className="badge">{t.selo}</p>
          <h1>{t.cta}</h1>
          <p>{t.nota}</p>
          <ListaForm lingua={lingua} />
        </div>
      </section>
    </Moldura>
  );
}
