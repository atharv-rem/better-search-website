import { figures, type FigureName } from './figures';

/**
 * Fills every empty <svg data-fg="name"> with its figure and adds the figures' keyframes in one
 * <style> at the end of <head>, after figures.css, as the inline styles were before.
 * Returns the names drawn. Unknown names are left empty.
 */
export function drawFigures(doc: Document): string[] {
	const drawn: string[] = [];
	let css = '';
	for (const el of doc.querySelectorAll<SVGSVGElement>('svg[data-fg]')) {
		const name = el.dataset.fg as FigureName;
		const figure = Object.hasOwn(figures, name) ? figures[name] : undefined;
		if (!figure || el.childElementCount) continue;
		el.innerHTML = figure.svg;
		css += figure.css;
		drawn.push(name);
	}
	if (css) {
		const style = doc.createElement('style');
		style.dataset.fgStyles = '';
		style.textContent = css;
		doc.head.append(style);
	}
	return drawn;
}
