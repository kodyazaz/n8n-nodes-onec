/* eslint-disable @n8n/community-nodes/no-restricted-imports */
import { describe, it, expect, vi } from 'vitest';
import type { IExecuteFunctions } from 'n8n-workflow';
import { OneCKodyaz } from '../nodes/OneC/OneCKodyaz.node';

function context(
	parameters: (item: number) => Record<string, unknown>,
	request: ReturnType<typeof vi.fn>,
	options: { items?: number; staticData?: Record<string, unknown> } = {},
) {
	return {
		getInputData: () => Array.from({ length: options.items ?? 1 }, () => ({ json: {} })),
		getNodeParameter: (name: string, item: number, fallback?: unknown) =>
			parameters(item)[name] ?? fallback,
		getCredentials: async () => ({ baseUrl: 'http://server/base/hs/api/' }),
		getNode: () => ({
			name: '1C',
			type: 'oneCKodyaz',
			typeVersion: 1,
			position: [0, 0],
			parameters: {},
		}),
		getTimezone: () => 'Asia/Baku',
		getWorkflowStaticData: () => options.staticData ?? {},
		continueOnFail: () => false,
		helpers: { httpRequestWithAuthentication: request },
	} as unknown as IExecuteFunctions;
}

const run = (ctx: IExecuteFunctions) => new OneCKodyaz().execute.call(ctx);

describe('1C Kodyaz node', () => {
	it('writes every input item and links each result to it', async () => {
		const request = vi.fn().mockResolvedValue(['ok']);
		const parameters = (item: number) => ({
			operation: 'createOrUpdate',
			entityPath: '/Справочник/Kontragent',
			inputMode: 'manualJson',
			jsonBody: `{"Наименование":"Item ${item}"}`,
		});

		const [output] = await run(context(parameters, request, { items: 2 }));

		expect(request.mock.calls.map((call) => call[1].body)).toEqual([
			{ Наименование: 'Item 0' },
			{ Наименование: 'Item 1' },
		]);
		expect(output.map((row) => row.pairedItem)).toEqual([{ item: 0 }, { item: 1 }]);
	});

	it('does not repeat a failed POST', async () => {
		const request = vi
			.fn()
			.mockRejectedValue(Object.assign(new Error('reset'), { code: 'ECONNRESET' }));
		const parameters = () => ({
			operation: 'createOrUpdate',
			entityPath: '/Документ/Sale',
			inputMode: 'manualJson',
			jsonBody: '{}',
		});

		await expect(run(context(parameters, request))).rejects.toThrow();
		expect(request).toHaveBeenCalledTimes(1);
	});

	it('reports objects added and removed since the previous check', async () => {
		const staticData = {};
		const request = vi
			.fn()
			.mockResolvedValueOnce([{ tip: 'Документ', ad: 'A' }])
			.mockResolvedValueOnce([{ tip: 'Документ', ad: 'B' }]);
		const ctx = context(() => ({ operation: 'watchMetadata', silentOnError: false }), request, {
			staticData,
		});

		const [first] = await run(ctx);
		const [second] = await run(ctx);

		expect(first[0].json._status).toBe('initialized');
		expect(second.map((row) => [row.json.changeType, row.json.count])).toEqual([
			['added', 1],
			['removed', 1],
		]);
	});

	it('reads every page of new documents', async () => {
		const request = vi
			.fn()
			.mockResolvedValueOnce({ meta: { total: 2, page: 1, totalPages: 2 }, data: [{ Номер: '1' }] })
			.mockResolvedValueOnce({
				meta: { total: 2, page: 2, totalPages: 2 },
				data: [{ Номер: '2' }],
			});
		const parameters = () => ({
			operation: 'watchDocuments',
			entityPath: '/Документ/Sale',
			silentOnError: false,
		});

		const [output] = await run(context(parameters, request));

		expect(output.map((row) => row.json.Номер)).toEqual(['1', '2']);
		expect(request.mock.calls[0][1].qs.start).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
	});
});
