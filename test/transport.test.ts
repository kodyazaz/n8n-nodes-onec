/* eslint-disable @n8n/community-nodes/no-restricted-imports */
import { describe, it, expect } from 'vitest';
import { isRetryable, oneCErrorDetail } from '../nodes/OneC/shared/transport';

describe('isRetryable', () => {
	it.each([
		{ httpCode: 429 },
		{ httpCode: '503' },
		{ code: 'ETIMEDOUT' },
		{ cause: { code: 'ECONNRESET' } },
	])('retries %o', (error) => expect(isRetryable(error)).toBe(true));

	it.each([{ httpCode: 404 }, { httpCode: 500 }, {}, null, undefined])(
		'does not retry %o',
		(error) => expect(isRetryable(error)).toBe(false),
	);
});

describe('oneCErrorDetail', () => {
	const failed = (data: unknown) => ({
		message: 'Request failed with status code 400',
		response: { data },
	});

	it.each([
		[{ error: 'Object not found' }, 'Object not found'],
		['{"error": "Object not found"}', 'Object not found'],
		[['Only catalogs and documents'], 'Only catalogs and documents'],
		['Internal 1C error', 'Internal 1C error'],
	])('reads the 1C explanation from %o', (data, expected) =>
		expect(oneCErrorDetail(failed(data))).toBe(expected),
	);

	it('falls back to the transport message', () => {
		expect(oneCErrorDetail(failed(undefined))).toBe('Request failed with status code 400');
		expect(oneCErrorDetail(new Error('connect ECONNREFUSED'))).toBe('connect ECONNREFUSED');
	});
});
