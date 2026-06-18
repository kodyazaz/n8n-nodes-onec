import { describe, it, expect } from 'vitest';

// extractEntityPath — inline test (funksiya modul səviyyəsində export olunmadığı üçün məntiq təkrarlanır)
function extractEntityPath(raw: unknown): string {
	if (typeof raw === 'string') return raw;
	if (raw && typeof raw === 'object' && 'value' in raw) {
		return (raw as { value: string }).value;
	}
	return '';
}

describe('extractEntityPath', () => {
	it('string input qaytarır', () => {
		expect(extractEntityPath('/Справочник/Kontragent')).toBe('/Справочник/Kontragent');
	});

	it('resourceLocator obyektindən value çıxarır', () => {
		expect(extractEntityPath({ value: '/Документ/AlışSənədi', mode: 'list' })).toBe('/Документ/AlışSənədi');
	});

	it('boş obyekt üçün boş sətir qaytarır', () => {
		expect(extractEntityPath({})).toBe('');
	});

	it('null üçün boş sətir qaytarır', () => {
		expect(extractEntityPath(null)).toBe('');
	});

	it('undefined üçün boş sətir qaytarır', () => {
		expect(extractEntityPath(undefined)).toBe('');
	});

	it('ədəd üçün boş sətir qaytarır', () => {
		expect(extractEntityPath(123)).toBe('');
	});
});
