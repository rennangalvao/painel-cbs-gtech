// Marca e contato: mesmos dados do site institucional (gtech-site/src/data/site.mjs).
export const EMPRESA = {
	nome: "G-TECH SYSTEMS",
	razao: "G-TECH AUTOMACAO E SISTEMAS LTDA",
	cnpj: "68.816.887/0001-24",
	cidade: "Palmas/TO",
};

const FONE = "5563981212444";
export const waLink = (msg) => `https://wa.me/${FONE}?text=${encodeURIComponent(msg)}`;
export const WHATS = waLink("Olá, G-TECH! Vi o Painel CBS e quero uma demonstração para a minha empresa.");

export const DOC_OFICIAL = "https://docs.receitafederal.gov.br/apuracao-cbs/";

// caminho interno respeitando o subcaminho da prévia
export const url = (caminho) => import.meta.env.BASE_URL.replace(/\/$/, "") + caminho;

export const SITUACAO = {
	verde: { rotulo: "Em dia", sinal: "✓" },
	amarelo: { rotulo: "Atenção", sinal: "!" },
	vermelho: { rotulo: "Urgente", sinal: "✕" },
	semdados: { rotulo: "Sem dados", sinal: "?" },
};

export const RAMOS = [
	{ titulo: "Comércio", texto: "Muita nota de venda por dia. O painel soma a CBS de cada uma e mostra o que já foi recolhido na hora da compra." },
	{ titulo: "Indústria", texto: "Compra muito insumo. Cada crédito aparece com a situação: liberado, usado ou travado esperando o fornecedor pagar." },
	{ titulo: "Serviços", texto: "Poucas notas, valor alto. Um débito esquecido pesa; o painel avisa antes do vencimento." },
	{ titulo: "Transporte", texto: "CT-e de vários tomadores. Dá para ver quem já recolheu a CBS como adquirente e quem deixou para você." },
	{ titulo: "Saúde", texto: "Clínicas e laboratórios com alíquota reduzida conferem se a CBS apurada bate com o que foi faturado." },
	{ titulo: "Construção", texto: "Obra longa, compras grandes. O crédito de cada nota de material fica rastreado até ser usado." },
	{ titulo: "Agronegócio", texto: "Insumo caro e safra concentrada. O saldo credor do período aparece separado do que ainda não liberou." },
	{ titulo: "Contabilidade", texto: "A carteira inteira numa tela. Você liga para o cliente em vermelho antes de ele ligar para você." },
];
