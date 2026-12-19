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
			const p = mapa.get(pa) ?? { pa, debito: 0, credito: 0, pago: 0, aberto: 0 };
			p.debito += soma(debitos, (d) => d.cbs.apurado);
			p.credito += soma(e.dados.creditos.find((c) => c.pa === pa)?.creditos ?? [], (c) => c.cbs.apurado);
			p.pago += soma(debitos, (d) => d.cbs.extinto);
			p.aberto += soma(debitos, (d) => d.cbs.saldoDevedor);
			mapa.set(pa, p);
		}
	const ordem = (pa) => pa.slice(3) + pa.slice(0, 2);
	return [...mapa.values()].sort((a, b) => ordem(a.pa).localeCompare(ordem(b.pa)));
}

// Como a CBS apurada foi quitada: DARF da própria empresa (tipo 2, PCONT), recolhimento do cliente na
// compra (tipo 1, RAD) ou ainda em aberto. Os tipos estão na tabela de domínio da documentação oficial.
export function quitacao({ debitos, pagamentos }) {
	const partes = pagamentos.flatMap((g) => g.pagamentos);
	const porTipo = (tipo) => soma(partes.filter((p) => p.tipo === tipo).flatMap((p) => p.composicao), (c) => c.total);
	const ds = debitos.flatMap((a) => a.debitos);
	return { apurado: soma(ds, (d) => d.cbs.apurado), empresa: porTipo(2), cliente: porTipo(1), aberto: soma(ds, (d) => d.cbs.saldoDevedor) };
}

// Fornecedores cujas notas ainda têm crédito a apropriar, do maior valor parado para o menor.
// shortcut: lê o CNPJ do emitente nas posições 7 a 20 da chave (NF-e, CT-e); NFS-e nacional tem outro formato.
export function fornecedoresTravando(creditos) {
	const mapa = new Map();
	for (const c of creditos.flatMap((a) => a.creditos)) {
		const valor = c.cbs.apropriacao.aApropriar;
		if (!valor) continue;
		const cnpj = c.chave.slice(6, 20);
		const f = mapa.get(cnpj) ?? { cnpj, notas: 0, valor: 0 };
		f.notas++;
		f.valor = Math.round((f.valor + valor) * 100) / 100;
		mapa.set(cnpj, f);
	}
	return [...mapa.values()].sort((a, b) => b.valor - a.valor);
}

export const cnpjBase = (c) => `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5)}`;
export const cnpjCompleto = (c) => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
// busca sem diferenciar maiúsculas nem acentos
export const normalizar = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
