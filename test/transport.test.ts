/* eslint-disable @n8n/community-nodes/no-restricted-imports */
import { describe, it, expect } from 'vitest';
import { isRetryable } from '../nodes/OneC/shared/transport';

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
