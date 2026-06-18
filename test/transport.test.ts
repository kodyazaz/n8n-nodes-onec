import { describe, it, expect } from 'vitest';

function isRetryable(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const err = error as Record<string, unknown>;
	if (err.httpCode && [429, 503].includes(Number(err.httpCode))) return true;
	if (err.code && ['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND'].includes(String(err.code))) return true;
	return false;
}

const RETRY_DELAYS = [3000, 5000, 10000];

describe('Retry logic', () => {
	it('429 Too Many Requests retryable olmalıdır', () => {
		expect(isRetryable({ httpCode: 429 })).toBe(true);
	});

	it('503 Service Unavailable retryable olmalıdır', () => {
		expect(isRetryable({ httpCode: 503 })).toBe(true);
	});

	it('ETIMEDOUT retryable olmalıdır', () => {
		expect(isRetryable({ code: 'ETIMEDOUT' })).toBe(true);
	});

	it('ECONNREFUSED retryable olmalıdır', () => {
		expect(isRetryable({ code: 'ECONNREFUSED' })).toBe(true);
	});

	it('404 Not Found retryable OLMAMALIDIR', () => {
		expect(isRetryable({ httpCode: 404 })).toBe(false);
	});

	it('500 Internal Server retryable OLMAMALIDIR', () => {
		expect(isRetryable({ httpCode: 500 })).toBe(false);
	});

	it('null error retryable deyil', () => {
		expect(isRetryable(null)).toBe(false);
	});

	it('undefined error retryable deyil', () => {
		expect(isRetryable(undefined)).toBe(false);
	});

	it('retry delay-lər artan olmalıdır', () => {
		expect(RETRY_DELAYS[0]).toBe(3000);
		expect(RETRY_DELAYS[1]).toBe(5000);
		expect(RETRY_DELAYS[2]).toBe(10000);
		expect(RETRY_DELAYS[0]).toBeLessThan(RETRY_DELAYS[1]);
		expect(RETRY_DELAYS[1]).toBeLessThan(RETRY_DELAYS[2]);
	});
});
