// drawFigures runs in the browser; Vite loads it here (figures.ts imports a .png) and a small fake
// document stands in for the DOM.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

let vite;
let drawFigures;
let figures;

before(async () => {
	vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
	({ drawFigures } = await vite.ssrLoadModule('/src/components/features/draw.ts'));
	({ figures } = await vite.ssrLoadModule('/src/components/features/figures.ts'));
});
after(() => vite?.close());

function fakeDocument(names) {
	const svgs = names.map((fg) => ({ dataset: { fg }, childElementCount: 0, innerHTML: '' }));
	const appended = [];
	return {
		svgs,
		appended,
		querySelectorAll: (selector) => (selector === 'svg[data-fg]' ? svgs : []),
		createElement: (tag) => ({ tag, dataset: {}, textContent: '' }),
		head: { append: (el) => appended.push(el) },
	};
}

describe('drawFigures', () => {
	it('draws every figure into its placeholder and adds the keyframes once', () => {
		const names = Object.keys(figures);
		assert.equal(names.length, 12);
		const doc = fakeDocument(names);
		assert.deepEqual(drawFigures(doc), names);
		doc.svgs.forEach((svg, i) => assert.equal(svg.innerHTML, figures[names[i]].svg));
		assert.equal(doc.appended.length, 1);
		assert.equal(doc.appended[0].tag, 'style');
		assert.equal(doc.appended[0].textContent, names.map((n) => figures[n].css).join(''));
	});

	it('skips unknown names, inherited keys and figures already drawn', () => {
		const doc = fakeDocument(['nope', 'toString', 'memory']);
		doc.svgs[2].childElementCount = 3;
		assert.deepEqual(drawFigures(doc), []);
		assert.equal(doc.appended.length, 0);
		assert.equal(doc.svgs[0].innerHTML, '');
	});
});
