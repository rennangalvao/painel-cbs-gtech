// Totais e semáforo de uma empresa a partir dos quatro arquivos de retorno (spec FR-003).
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const dinheiro = (v) => brl.format(v);
const soma = (lista, f) => Math.round(lista.reduce((t, x) => t + (f(x) ?? 0), 0) * 100) / 100;

// O arquivo de débitos não traz vencimento. Usamos dia 20 do mês seguinte ao período de apuração,
// que é o que aparece nos exemplos oficiais de pagamentos (pa 08/2026 → vencimento 2026-09-20).
export function vencimentoDoPa(pa) {
	const [mes, ano] = pa.split("/").map(Number);
	return new Date(Date.UTC(ano, mes, 20));
}

export function resumir({ debitos, creditos, pagamentos, recolhimentos }, hoje) {
	const dia = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate());
	let vencido = 0, aVencer = 0, proximo = null;
	for (const { pa, debitos: ds } of debitos) {
		const saldo = soma(ds, (d) => d.cbs.saldoDevedor);
		if (!saldo) continue;
		const venc = vencimentoDoPa(pa);
		const dias = Math.round((venc - dia) / 864e5);
		if (dias < 0) vencido += saldo;
		else if (dias <= 7) { aVencer += saldo; proximo = proximo && proximo < venc ? proximo : venc; }
	}
	const todosCreditos = creditos.flatMap((a) => a.creditos);
	const totais = {
		aPagar: soma(debitos.flatMap((a) => a.debitos), (d) => d.cbs.saldoDevedor),
		vencido: Math.round(vencido * 100) / 100,
		creditoDisponivel: soma(todosCreditos, (c) => c.cbs.apropriacao.utilizacao.naoUtilizado.saldoCredor),
		creditoTravado: soma(todosCreditos, (c) => c.cbs.apropriacao.aApropriar),
		pago: soma(pagamentos.flatMap((a) => a.pagamentos).flatMap((p) => p.composicao), (c) => c.total),
		recolhido: soma(recolhimentos.flatMap((a) => a.pagamentos).flatMap((p) => p.composicao), (c) => c.total),
	};
	const travados = todosCreditos.filter((c) => c.cbs.apropriacao.aApropriar).length;
	const semMovimento = !debitos.length && !creditos.length && !pagamentos.length && !recolhimentos.length;

	let cor = "verde", motivo = semMovimento ? "Sem movimento de CBS no período." : totais.aPagar ? "CBS em dia: nada vence nos próximos 7 dias." : "CBS quitada e créditos apropriados.";
	if (totais.creditoTravado) {
		cor = "amarelo";
		motivo = `${dinheiro(totais.creditoTravado)} de crédito travado em ${travados} ${travados === 1 ? "nota" : "notas"}: o fornecedor ainda não pagou a CBS.`;
	}
	if (aVencer) {
		cor = "amarelo";
		motivo = `${dinheiro(aVencer)} de CBS vencem em ${proximo.toLocaleDateString("pt-BR", { timeZone: "UTC" })}.` + (totais.creditoTravado ? ` Há também ${dinheiro(totais.creditoTravado)} de crédito travado.` : "");
	}
	if (vencido) {
		cor = "vermelho";
		motivo = `${dinheiro(totais.vencido)} de CBS vencida e sem pagamento.` + (totais.creditoTravado ? ` Há também ${dinheiro(totais.creditoTravado)} de crédito travado.` : "");
	}
	// Alertas: o que fazer, do mais grave para o mais leve. A saída do RAD está na documentação oficial
	// ("recolhimentos que extinguem débitos de fornecedores e apropriam créditos das aquisições").
	const alertas = [];
	if (vencido) alertas.push({ nivel: "vermelho", titulo: "CBS vencida e sem pagamento", valor: totais.vencido, acao: "Emitir o DARF e pagar. Débito em aberto acumula multa e juros." });
	if (aVencer) alertas.push({ nivel: "amarelo", titulo: `CBS vence em ${proximo.toLocaleDateString("pt-BR", { timeZone: "UTC" })}`, valor: Math.round(aVencer * 100) / 100, acao: "Programar o pagamento ou confirmar se o cliente vai recolher na compra." });
	if (totais.creditoTravado) alertas.push({ nivel: "amarelo", titulo: `Crédito travado em ${travados} ${travados === 1 ? "nota" : "notas"}`, valor: totais.creditoTravado, acao: "Cobrar o fornecedor ou recolher a CBS como adquirente para liberar o crédito." });
	return { cor, motivo, totais, alertas };
}
