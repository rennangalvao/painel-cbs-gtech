import test from "node:test";
import assert from "node:assert/strict";
import { EMPRESAS } from "../src/data/empresas.mjs";
import { consultar, ErroCbs } from "../src/lib/cbs/cliente.mjs";
import { BASE_SIMULADA, criarSimulador } from "../src/lib/cbs/simulador.mjs";
import { resumir, vencimentoDoPa } from "../src/lib/cbs/situacao.mjs";
import { montarCarteira } from "../src/lib/carteira.mjs";

const hoje = new Date(Date.UTC(2026, 11, 15));
const base = BASE_SIMULADA;
const pedir = (fetch, extra = {}) => consultar({ base, token: "sim-10000001", api: "debitos", cnpj: "10000001", fetch, ...extra });

test("fluxo oficial: pedido, situação, download e arquivo no formato da Receita", async () => {
	const chamadas = [];
	const sim = criarSimulador({ empresas: EMPRESAS, hoje });
	const arq = await pedir((u, i) => (chamadas.push(`${i?.method ?? "GET"} ${new URL(u).pathname.split("/v2/")[1].split("/")[0]}`), sim(u, i)));
	assert.deepEqual(chamadas, ["POST debitos", "GET situacao", "GET situacao", "GET download", "GET arquivo"]);
	assert.equal(arq.ni, "10000001");
	assert.match(arq.apuracao[0].pa, /^\d{2}\/\d{4}$/);
	const d = arq.apuracao[0].debitos[0];
	assert.equal(d.chave.length, 44);
	assert.equal(typeof d.cbs.apurado, "number");
	assert.equal(typeof d.cbs.saldoDevedor, "number");
});

test("erros da API: sem credencial, CNPJ inválido e cota de 4 por dia", async () => {
	const sim = criarSimulador({ empresas: EMPRESAS, hoje });
	await assert.rejects(pedir(sim, { token: "outra" }), (e) => e instanceof ErroCbs && e.status === 401);
	await assert.rejects(pedir(sim, { cnpj: "123" }), (e) => e.codigo === "CNPJ_INVALIDO");
	for (let i = 0; i < 4; i++) await pedir(sim);
	await assert.rejects(pedir(sim), (e) => e.status === 429);
});

test("cliente desiste quando a solicitação não conclui ou dá erro", async () => {
	const preso = async (u) => Response.json(u.includes("/situacao/") ? { situacao: "PENDENTE" } : { tiqueteSolicitacao: "t" }, { status: 201 });
	await assert.rejects(pedir(preso, { tentativas: 3 }), (e) => e.codigo === "SEM_CONCLUSAO");
	const falho = async (u) => Response.json(u.includes("/situacao/") ? { situacao: "ERRO", codigoErro: "X" } : { tiqueteSolicitacao: "t" });
	await assert.rejects(pedir(falho), (e) => e.codigo === "X");
});

test("vencimento: dia 20 do mês seguinte, inclusive na virada do ano", () => {
	assert.equal(vencimentoDoPa("08/2026").toISOString().slice(0, 10), "2026-09-20");
	assert.equal(vencimentoDoPa("12/2026").toISOString().slice(0, 10), "2027-01-20");
});

test("semáforo: vermelho vence amarelo, crédito travado é amarelo, resto verde", () => {
	const deb = (pa, saldoDevedor) => ({ pa, debitos: [{ cbs: { apurado: 100, saldoDevedor } }] });
	const cred = (aApropriar) => ({ pa: "12/2026", creditos: [{ cbs: { apurado: 50, apropriacao: { aApropriar, utilizacao: { naoUtilizado: { saldoCredor: 50 - aApropriar } } } } }] });
	const r = (debitos, creditos = []) => resumir({ debitos, creditos, pagamentos: [], recolhimentos: [] }, hoje);
	assert.equal(r([deb("10/2026", 100)], [cred(50)]).cor, "vermelho");
	assert.equal(r([deb("11/2026", 100)]).cor, "amarelo"); // vence em 20/12, daqui a 5 dias
	assert.equal(r([deb("12/2026", 100)]).cor, "verde"); // vence em 20/01
	assert.equal(r([deb("11/2026", 0)], [cred(50)]).cor, "amarelo");
	assert.equal(r([deb("11/2026", 0)], [cred(0)]).totais.creditoDisponivel, 50);
	assert.equal(r([]).motivo, "Sem movimento de CBS no período.");
});

test("carteira de demonstração cobre as três cores e pelo menos seis ramos", async () => {
	const carteira = await montarCarteira({ hoje });
	const cor = Object.fromEntries(carteira.map((e) => [e.perfil, e.cor]));
	assert.deepEqual(cor, { emDia: "verde", travado: "amarelo", aVencer: "amarelo", vencido: "vermelho", parado: "verde" });
	assert.ok(new Set(carteira.map((e) => e.ramo)).size >= 6);
	// SC-002: o que foi extinto nos débitos é exatamente o que aparece como pago
	for (const e of carteira) {
		const extinto = e.dados.debitos.flatMap((a) => a.debitos).reduce((t, d) => t + (d.cbs.extinto ?? 0), 0);
		assert.ok(Math.abs(extinto - e.totais.pago) < 0.005, e.nome);
	}
});

test("uma empresa que falha não derruba a carteira", async () => {
	const sim = criarSimulador({ empresas: EMPRESAS, hoje });
	const fetch = (u, i) => (u.includes("10000003") ? Promise.reject(new Error("rede")) : sim(u, i));
	const carteira = await montarCarteira({ hoje, fetch });
	assert.equal(carteira.find((e) => e.cnpj === "10000003").cor, "semdados");
	assert.equal(carteira.filter((e) => e.cor !== "semdados").length, EMPRESAS.length - 1);
});

test("visões do sistema: alertas ordenados, agenda de vencimentos e períodos batem com a carteira", async () => {
	const { alertasDaCarteira, vencimentos, porPeriodo } = await import("../src/lib/visao.mjs");
	const carteira = await montarCarteira({ hoje });
	const alertas = alertasDaCarteira(carteira);
	assert.equal(alertas[0].nivel, "vermelho");
	assert.ok(alertas.every((a) => a.acao && a.valor > 0));
	assert.equal(alertas.filter((a) => a.nivel === "vermelho").length, carteira.filter((e) => e.cor === "vermelho").length);
	const agenda = vencimentos(carteira, hoje);
	assert.ok(agenda[0].dias < 0, "o vencido vem primeiro");
	const total = (lista, f) => Math.round(lista.reduce((t, x) => t + f(x), 0) * 100);
	assert.equal(total(agenda, (v) => v.valor), total(carteira, (e) => e.totais?.aPagar ?? 0));
	const periodos = porPeriodo(carteira);
	assert.equal(periodos.length, 12);
	assert.deepEqual(periodos.map((p) => p.pa).slice(-3), ["10/2026", "11/2026", "12/2026"]);
	assert.equal(periodos[0].pa, "01/2026");
	// períodos antigos estão quitados: só os três últimos podem ter saldo
	assert.ok(periodos.slice(0, -3).every((p) => p.aberto === 0 && Math.abs(p.pago - p.debito) < 0.005));
	assert.ok(periodos.every((p) => p.credito > 0));
	assert.equal(total(periodos, (p) => p.aberto), total(carteira, (e) => e.totais?.aPagar ?? 0));
	assert.equal(carteira[0].consultas.length, 4);
});

test("quitação e fornecedores que travam crédito batem com os totais da empresa", async () => {
	const { quitacao, fornecedoresTravando, cnpjCompleto, normalizar } = await import("../src/lib/visao.mjs");
	const carteira = await montarCarteira({ hoje });
	for (const e of carteira) {
		const q = quitacao(e.dados);
		assert.ok(Math.abs(q.empresa + q.cliente + q.aberto - q.apurado) < 0.01, e.nome);
		assert.ok(Math.abs(q.aberto - e.totais.aPagar) < 0.005, e.nome);
		const fs = fornecedoresTravando(e.dados.creditos);
		assert.ok(Math.abs(fs.reduce((t, f) => t + f.valor, 0) - e.totais.creditoTravado) < 0.01, e.nome);
		assert.equal(fs.length > 0, e.perfil === "travado", e.nome);
		assert.ok(fs.every((f, i) => /^\d{14}$/.test(f.cnpj) && (i === 0 || fs[i - 1].valor >= f.valor)));
		if (fs.length) assert.ok(fs.some((f) => f.notas > 1), "fornecedor se repete entre as notas");
	}
	assert.equal(cnpjCompleto("12345678000190"), "12.345.678/0001-90");
	assert.equal(normalizar("  Código VIVO "), "codigo vivo");
});
