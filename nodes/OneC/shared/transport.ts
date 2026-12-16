import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, sleep } from 'n8n-workflow';

const RETRYABLE_STATUS = new Set([429, 503]);
const RETRYABLE_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND']);
export const RETRY_DELAYS = [3000, 5000, 10000];

export function isRetryable(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const err = error as { httpCode?: unknown; code?: unknown; cause?: { code?: unknown } };
	if (err.httpCode && RETRYABLE_STATUS.has(Number(err.httpCode))) return true;
	return [err.code, err.cause?.code].some((code) => RETRYABLE_CODES.has(String(code)));
}

/** The explanation the 1C service put in the response body, if there is one. */
export function oneCErrorDetail(error: unknown): string {
	const err = (error ?? {}) as {
		message?: string;
		response?: { data?: unknown; body?: unknown };
		cause?: { response?: { data?: unknown; body?: unknown } };
		context?: { data?: unknown };
	};
	const response = err.response ?? err.cause?.response;
	let data: unknown = response?.data ?? response?.body ?? err.context?.data;

	if (typeof data === 'string') {
		try {
			data = JSON.parse(data);
		} catch {
			// Not JSON: 1C web server errors arrive as plain text.
		}
	}

	let detail = '';
	if (typeof data === 'string') detail = data;
	else if (Array.isArray(data)) detail = data.filter((row) => typeof row === 'string').join('; ');
	else if (data && typeof data === 'object') detail = String((data as { error?: unknown }).error ?? '');

	return detail.trim().slice(0, 500) || err.message || '';
}

export async function oneCApiRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	resource: string,
	qs: IDataObject = {},
	body: IDataObject | undefined = undefined,
) {
	const credentials = await this.getCredentials('oneCApi');
	const base = String(credentials.baseUrl).replace(/\/+$/, '');
	const path = resource.startsWith('/') ? resource : `/${resource}`;

	const options: IHttpRequestOptions = {
		method,
		qs,
		body,
		url: `${base}${path}`,
		json: true,
		timeout: 120000,
	};

	// Only reads are retried: repeating a POST could create a duplicate record in 1C.
	const maxRetries = method === 'GET' ? RETRY_DELAYS.length : 0;

	for (let attempt = 0; ; attempt++) {
		try {
			return await this.helpers.httpRequestWithAuthentication.call(this, 'oneCApi', options);
		} catch (error) {
			if (attempt < maxRetries && isRetryable(error)) {
				await sleep(RETRY_DELAYS[attempt]);
				continue;
			}
			const detail = oneCErrorDetail(error);
			throw new NodeApiError(this.getNode(), error as JsonObject, {
				message: detail
					? `The request to the 1C server failed: ${detail}`
					: 'The request to the 1C server failed',
				description: detail,
			});
		}
	}
}
