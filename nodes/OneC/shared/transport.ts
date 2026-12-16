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
			throw new NodeApiError(this.getNode(), error as JsonObject, {
				message: 'The request to the 1C server failed',
				description: (error as Error).message,
			});
		}
	}
}
