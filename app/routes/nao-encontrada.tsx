import { Link } from "react-router";

export const meta = () => [{ title: "Não encontrada · RaiaFi" }];

export default function NaoEncontrada() {
  return (
    <>
      <div className="top"><div><h1>Página não encontrada</h1></div></div>
      <Link className="b g" to="/">Voltar ao Painel</Link>
    </>
  );
}
