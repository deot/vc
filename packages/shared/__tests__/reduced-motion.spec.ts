// @vitest-environment jsdom
import { vi } from 'vitest';
import { prefersReducedMotion } from '@deot/vc-shared';

describe('prefersReducedMotion', () => {
	const original = window.matchMedia;
	afterEach(() => {
		window.matchMedia = original;
	});

	it('按系统设置返回，每次重新读取', () => {
		let matches = true;
		const matchMedia = vi.fn(() => ({ matches }));
		window.matchMedia = matchMedia as any;
		expect(prefersReducedMotion()).toBe(true);
		expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
		matches = false;
		expect(prefersReducedMotion()).toBe(false);
	});

	it('不支持 matchMedia 时为 false', () => {
		window.matchMedia = undefined as any;
		expect(prefersReducedMotion()).toBe(false);
	});
});
