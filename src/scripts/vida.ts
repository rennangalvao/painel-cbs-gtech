// Movimento da interface: entrada ao rolar, brilho que segue o cursor e números que contam.
// Tudo é enfeite: sem JavaScript ou com "reduzir movimento" o conteúdo aparece inteiro e parado.
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function contar(el: HTMLElement, ate: number) {
	const de = Number(el.dataset.valor ?? 0);
	el.dataset.valor = String(ate);
	if (calmo || de === ate) return void (el.textContent = brl.format(ate));
	const inicio = performance.now();
	const passo = (agora: number) => {
		const t = Math.min(1, (agora - inicio) / 700);
		el.textContent = brl.format(de + (ate - de) * (1 - (1 - t) ** 3));
		// só continua se ninguém pediu outro valor no meio do caminho
		if (t < 1 && el.dataset.valor === String(ate)) requestAnimationFrame(passo);
	};
	requestAnimationFrame(passo);
}

export function iniciar() {
	const ver = new IntersectionObserver(
		(entradas) => {
			for (const e of entradas) {
				if (!e.isIntersecting) continue;
				const el = e.target as HTMLElement;
				el.classList.add("visto");
				if (el.dataset.contar) { el.dataset.valor = "0"; contar(el, Number(el.dataset.contar)); }
				ver.unobserve(el);
			}
		},
		{ threshold: 0.15 },
	);
	document.querySelectorAll<HTMLElement>("[data-surge], [data-contar]").forEach((el) => ver.observe(el));
	document.querySelectorAll("[data-imprimir]").forEach((bt) => bt.addEventListener("click", () => print()));

	if (!matchMedia("(hover: hover)").matches) return;
	document.addEventListener("pointermove", (ev) => {
		const c = (ev.target as Element).closest?.<HTMLElement>(".cartao");
		if (!c) return;
		const r = c.getBoundingClientRect();
		c.style.setProperty("--mx", `${ev.clientX - r.left}px`);
		c.style.setProperty("--my", `${ev.clientY - r.top}px`);
	});
}
