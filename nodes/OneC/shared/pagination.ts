import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { oneCApiRequest } from './transport';

export type OneCPage = {
	meta?: { total: number; page: number; totalPages: number };
	data?: IDataObject[];
};

const MAX_RECORDS = 50000;

export async function fetchPages(
	this: IExecuteFunctions,
	entityPath: string,
	qs: IDataObject,
	maxPages: number,
): Promise<IDataObject[]> {
	const records: IDataObject[] = [];

	for (let page = 1; page <= maxPages; page++) {
		const response = (await oneCApiRequest.call(this, 'GET', entityPath, {
			...qs,
			page: String(page),
		})) as OneCPage;

		records.push(...(response?.data ?? []));
		if (records.length > MAX_RECORDS) {
			throw new NodeOperationError(
				this.getNode(),
				`The result exceeds ${MAX_RECORDS} records. Narrow the date range or read page by page.`,
			);
		}

		const meta = response?.meta;
		if (!meta || meta.page >= meta.totalPages) break;
	}

	return records;
}
