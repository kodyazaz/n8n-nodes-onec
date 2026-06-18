import type { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { oneCApiRequest } from '../shared/transport';

export async function getEntityFields(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const rawEntityPath = this.getNodeParameter('entityPath', 0) as
		| string
		| { value: string; mode: string };

	let entityPath: string;
	if (typeof rawEntityPath === 'object' && rawEntityPath !== null && rawEntityPath.value) {
		entityPath = rawEntityPath.value;
	} else if (typeof rawEntityPath === 'string') {
		entityPath = rawEntityPath;
	} else {
		return [{ name: '— Əvvəlcə obyekt seçin —', value: '' }];
	}

	try {
		const response = (await oneCApiRequest.call(this, 'GET', entityPath, {
			pageSize: '1',
			page: '1',
		})) as { data: Array<Record<string, unknown>> };

		const records = response?.data || [];
		if (records.length === 0) {
			return [{ name: '— Bu obyektdə qeyd yoxdur —', value: '' }];
		}

		const fields: INodePropertyOptions[] = [];
		const seen = new Set<string>();

		for (const record of records) {
			for (const key of Object.keys(record)) {
				if (seen.has(key)) continue;
				if (key.startsWith('_batch')) continue;
				seen.add(key);

				const val = record[key];
				const typeLabel = val === null || val === undefined ? ' (boş)' : ` (${typeof val})`;
				fields.push({
					name: `${key}${typeLabel}`,
					value: key,
				});
			}
		}

		return fields.sort((a, b) => String(a.value).localeCompare(String(b.value)));
	} catch {
		return [{ name: '— API xətası — strukturu öyrənmək mümkün olmadı —', value: '' }];
	}
}
