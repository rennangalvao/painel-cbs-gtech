// Carteira de demonstração: empresas e CNPJs inventados (D-api-ipr-002). Nenhuma existe de verdade.
// `documento` é o tipo de documento fiscal das vendas (55 NF-e, 65 NFC-e, 57 CT-e, 91 NFS-e).
export const EMPRESAS = [
	{ cnpj: "10000001", nome: "Mercado Bom Preço", ramo: "Comércio", cidade: "Palmas/TO", perfil: "emDia", notas: 6, compras: 5, cbsPorNota: 1840, documento: 65 },
	{ cnpj: "10000002", nome: "Metalúrgica Serra Azul", ramo: "Indústria", cidade: "Gurupi/TO", perfil: "travado", notas: 4, compras: 6, cbsPorNota: 9200, documento: 55 },
	{ cnpj: "10000003", nome: "Clínica Vida Plena", ramo: "Saúde", cidade: "Araguaína/TO", perfil: "emDia", notas: 5, compras: 2, cbsPorNota: 760, documento: 91 },
	{ cnpj: "10000004", nome: "Transportes Rota Norte", ramo: "Transporte", cidade: "Porto Nacional/TO", perfil: "vencido", notas: 5, compras: 3, cbsPorNota: 3100, documento: 57 },
	{ cnpj: "10000005", nome: "Construtora Alicerce", ramo: "Construção", cidade: "Palmas/TO", perfil: "aVencer", notas: 3, compras: 5, cbsPorNota: 12400, documento: 55 },
	{ cnpj: "10000006", nome: "Restaurante Sabor da Terra", ramo: "Alimentação", cidade: "Paraíso do Tocantins/TO", perfil: "emDia", notas: 6, compras: 4, cbsPorNota: 420, documento: 65 },
	{ cnpj: "10000007", nome: "Agro Cerrado Insumos", ramo: "Agronegócio", cidade: "Pedro Afonso/TO", perfil: "travado", notas: 4, compras: 5, cbsPorNota: 6700, documento: 55 },
	{ cnpj: "10000008", nome: "Código Vivo Software", ramo: "Serviços", cidade: "Palmas/TO", perfil: "vencido", notas: 4, compras: 2, cbsPorNota: 1350, documento: 91 },
	{ cnpj: "10000009", nome: "Ótica Olhar Claro", ramo: "Comércio", cidade: "Dianópolis/TO", perfil: "parado", notas: 0, compras: 0, cbsPorNota: 0, documento: 65 },
];
