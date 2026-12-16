/* eslint-disable @n8n/community-nodes/no-restricted-imports */
import { describe, it, expect } from 'vitest';
import { diffKeys, extractEntityPath, toOneCDateTime } from '../nodes/OneC/shared/helpers';

describe('extractEntityPath', () => {
	it('reads a string or a resource locator', () => {
		expect(extractEntityPath('/Справочник/Kontragent')).toBe('/Справочник/Kontragent');
		expect(extractEntityPath({ mode: 'list', value: '/Документ/Sale' })).toBe('/Документ/Sale');
	});

	it.each([{}, null, undefined, 123])('returns an empty string for %o', (input) => {
		expect(extractEntityPath(input)).toBe('');
	});
});

describe('toOneCDateTime', () => {
	it('converts UTC to the workflow time zone', () => {
		expect(toOneCDateTime('2026-12-16T20:30:05.123Z', 'Asia/Baku')).toBe('2026-12-17T00:30:05');
	});

	it('keeps local values as they are', () => {
		expect(toOneCDateTime('2026-12-16T09:00:00', 'Asia/Baku')).toBe('2026-12-16T09:00:00');
		expect(toOneCDateTime('2026-12-16', 'Asia/Baku')).toBe('2026-12-16T00:00:00');
	});
});

describe('diffKeys', () => {
	it('finds added and removed objects', () => {
		expect(diffKeys(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
	});
});
