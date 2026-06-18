import type {
	IHookFunctions,
	IExecuteFunctions,
	IExecuteSingleFunctions,
	ILoadOptionsFunctions,
	IPollFunctions,
	IWebhookFunctions,
	IHttpRequestMethods,
	IDataObject,
	IHttpRequestOptions,
} from 'n8n-workflow';
import { NodeApiError, type INode } from 'n8n-workflow';

const RETRYABLE_CODES = new Set([429, 503]);
const RETRYABLE_ERRORS = new Set(['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND']);
const MAX_RETRIES = 3;
const RETRY_DELAYS = [3000, 5000, 10000];

async function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const err = error as Record<string, unknown>;
	if (err.httpCode && RETRYABLE_CODES.has(Number(err.httpCode))) return true;
	if (err.code && RETRYABLE_ERRORS.has(String(err.code))) return true;
	return false;
}

export async function oneCApiRequest(
	this:
		| IHookFunctions
		| IExecuteFunctions
		| IExecuteSingleFunctions
		| ILoadOptionsFunctions
		| IPollFunctions
		| IWebhookFunctions,
	method: IHttpRequestMethods,
	resource: string,
	qs: IDataObject = {},
	body: IDataObject | undefined = undefined,
) {
	const credentials = await this.getCredentials('oneCApi');
	const baseUrl = credentials.baseUrl as string;

	const normalizedBase = baseUrl.replace(/\/+$/, '');
	const normalizedResource = resource.startsWith('/') ? resource : `/${resource}`;

	const options: IHttpRequestOptions = {
		method,
		qs,
		body,
		url: `${normalizedBase}${normalizedResource}`,
		json: true,
		timeout: 120000,
	};

	let lastError: unknown;

	for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
		try {
			return await this.helpers.httpRequestWithAuthentication.call(this, 'oneCApi', options);
		} catch (error) {
			lastError = error;

			if (error instanceof NodeApiError) {
				throw error;
			}

			if (attempt < MAX_RETRIES && isRetryable(error)) {
				await delay(RETRY_DELAYS[attempt]);
				continue;
			}

			const node: INode = (this as IExecuteFunctions | IWebhookFunctions).getNode?.() ?? ({} as INode);
			throw new NodeApiError(node, error as any, {
				message: '1C serveri ilə əlaqə zamanı xəta baş verdi',
				description: (error as Error).message || 'Server cavab vermir və ya konfiqurasiya yanlışdır.',
			});
		}
	}

	throw lastError;
}
