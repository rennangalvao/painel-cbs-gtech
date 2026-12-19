// Visões agregadas da carteira para as telas do sistema (alertas, agenda de vencimentos, períodos).
import { vencimentoDoPa } from "./cbs/situacao.mjs";

const soma = (lista, f) => Math.round(lista.reduce((t, x) => t + (f(x) ?? 0), 0) * 100) / 100;
const peso = { vermelho: 0, amarelo: 1 };

export function alertasDaCarteira(carteira) {
	return carteira
		.flatMap((e) => e.alertas.map((a) => ({ ...a, empresa: e.nome, cnpj: e.cnpj, ramo: e.ramo })))
		.sort((a, b) => peso[a.nivel] - peso[b.nivel] || b.valor - a.valor);
}

// Um vencimento por empresa e período com saldo em aberto; `dias` negativo = vencido.
export function vencimentos(carteira, hoje) {
	return carteira
		.flatMap((e) =>
			(e.dados?.debitos ?? []).map(({ pa, debitos }) => {
				const data = vencimentoDoPa(pa);
				return { empresa: e.nome, cnpj: e.cnpj, pa, data, valor: soma(debitos, (d) => d.cbs.saldoDevedor), dias: Math.round((data - hoje) / 864e5) };
			}),
		)
		.filter((v) => v.valor > 0)
		.sort((a, b) => a.data - b.data || b.valor - a.valor);
}

export function porPeriodo(carteira) {
	const mapa = new Map();
	for (const e of carteira)
		for (const { pa, debitos } of e.dados?.debitos ?? []) {
			const p = mapa.get(pa) ?? { pa, pago: 0, aberto: 0 };
			p.pago += soma(debitos, (d) => d.cbs.extinto);
			p.aberto += soma(debitos, (d) => d.cbs.saldoDevedor);
			mapa.set(pa, p);
		}
	const ordem = (pa) => pa.slice(3) + pa.slice(0, 2);
	return [...mapa.values()].sort((a, b) => ordem(a.pa).localeCompare(ordem(b.pa)));
}
