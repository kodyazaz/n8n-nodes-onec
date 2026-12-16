import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';
import { fetchPages } from './shared/pagination';
import {
	diffKeys,
	extractEntityPath,
	metadataKey,
	toOneCDateTime,
	type MetadataItem,
} from './shared/helpers';
import { oneCApiRequest } from './shared/transport';
import { getEntityTypes } from './listSearch/getEntityTypes';
import { getEntityFields } from './listSearch/getEntityFields';

export class OneCKodyaz implements INodeType {
	description: INodeTypeDescription = {
		displayName: '1C Kodyaz',
		name: 'oneCKodyaz',
		icon: { light: 'file:../../icons/onec.svg', dark: 'file:../../icons/onec.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] }}',
		description: 'Read, write and watch 1C:Enterprise data over an HTTP service',
		defaults: { name: '1C Kodyaz' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'oneCApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Batch Read',
						value: 'batchRead',
						action: 'Read several 1C objects into one result',
						description:
							'Reads several objects one after another, labels each and returns a single result',
					},
					{
						name: 'Count Records',
						value: 'getCount',
						action: 'Count records of a 1C object',
						description: 'Returns only the number of records, without loading the data',
					},
					{
						name: 'Create or Update',
						value: 'createOrUpdate',
						action: 'Create or update a 1C object',
						description:
							'Creates or updates a catalog item, or creates a document. Use Get Structure first to see the expected fields.',
					},
					{
						name: 'Get Metadata',
						value: 'getMetadata',
						action: 'Get the list of 1C objects',
						description:
							'Lists all catalogs, documents, information registers and accumulation registers of the infobase',
					},
					{
						name: 'Get Records',
						value: 'getEntities',
						action: 'Get records of a 1C object',
						description:
							'Reads records of a catalog, document or register with paging and a date filter',
					},
					{
						name: 'Get Structure',
						value: 'getEntitySchema',
						action: 'Get the field structure of a 1C object',
						description:
							'Returns field names, types and example values taken from sample records. Useful for preparing a request body.',
					},
					{
						name: 'Raw Request',
						value: 'rawRequest',
						action: 'Send a custom GET request to the 1C API',
						description: 'Sends a GET request to any path of the 1C HTTP service',
					},
					{
						name: 'Watch Metadata Changes',
						value: 'watchMetadata',
						action: 'Detect added or removed 1C objects',
						description:
							'Detects objects added to or removed from the configuration. Use it after a Schedule Trigger.',
					},
					{
						name: 'Watch New Documents',
						value: 'watchDocuments',
						action: 'Find documents dated after the last check',
						description:
							'Finds documents dated after the last check. Use it after a Schedule Trigger.',
					},
				],
				default: 'getMetadata',
			},

			{
				displayName: 'Object',
				name: 'entityPath',
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						operation: [
							'getEntities',
							'getCount',
							'getEntitySchema',
							'createOrUpdate',
							'watchDocuments',
						],
					},
				},
				description: 'The 1C object, for example Справочник/Kontragent or Документ/AlışSənədi',
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						placeholder: 'Search for an object...',
						typeOptions: {
							searchListMethod: 'getEntityTypes',
							searchable: true,
							searchFilterRequired: false,
						},
						hint: 'Start typing to search',
					},
					{
						displayName: 'By Path',
						name: 'name',
						type: 'string',
						placeholder: 'e.g. /Справочник/Kontragent',
						validation: [
							{
								type: 'regex',
								properties: {
									regex: '^/?[^/\\s]+/[^/\\s]+$',
									errorMessage: 'Use the Type/Name format, for example /Справочник/Kontragent',
								},
							},
						],
					},
				],
			},

			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Page',
				name: 'page',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				displayOptions: { show: { operation: ['getEntities'], returnAll: [false] } },
				description: 'Page number, starting from 1',
			},
			{
				displayName: 'Page Size',
				name: 'pageSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 200 },
				default: 20,
				displayOptions: { show: { operation: ['getEntities'], returnAll: [false] } },
				description: 'Records per page, 200 at most',
			},
			{
				displayName: 'Start Date',
				name: 'start',
				type: 'dateTime',
				default: '',
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Return records dated on or after this moment',
			},
			{
				displayName: 'End Date',
				name: 'end',
				type: 'dateTime',
				default: '',
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Return records dated on or before this moment',
			},

			{
				displayName: 'Sample Size',
				name: 'schemaSampleSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5 },
				default: 1,
				displayOptions: { show: { operation: ['getEntitySchema'] } },
				description: 'How many records to read to build the structure',
			},

			{
				displayName: 'Input Mode',
				name: 'inputMode',
				type: 'options',
				options: [
					{
						name: 'Fields',
						value: 'fieldsMode',
						description: 'Pick field names from a list and enter values',
					},
					{ name: 'JSON', value: 'manualJson', description: 'Write the request body yourself' },
				],
				default: 'fieldsMode',
				displayOptions: { show: { operation: ['createOrUpdate'] } },
				description: 'How to provide the data',
			},
			{
				displayName: 'Fields',
				name: 'fields',
				placeholder: 'Add Field',
				description: 'Field and value pairs sent to 1C',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				default: {},
				displayOptions: { show: { operation: ['createOrUpdate'], inputMode: ['fieldsMode'] } },
				options: [
					{
						name: 'field',
						displayName: 'Field',
						values: [
							{
								displayName: 'Field Name or ID',
								name: 'name',
								type: 'options',
								typeOptions: {
									loadOptionsMethod: 'getEntityFields',
									loadOptionsDependsOn: ['entityPath'],
								},
								default: '',
								description:
									'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
							},
							{
								displayName: 'Value',
								name: 'value',
								type: 'string',
								default: '',
								description: 'Value of the field',
							},
						],
					},
				],
			},
			{
				displayName: 'JSON Body',
				name: 'jsonBody',
				type: 'json',
				default: '{}',
				required: true,
				displayOptions: { show: { operation: ['createOrUpdate'], inputMode: ['manualJson'] } },
				description: 'Request body, for example {"Наименование": "New product", "Код": "001"}',
			},

			{
				displayName: 'URL Path',
				name: 'rawUrl',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['rawRequest'] } },
				placeholder: '/GetMetadata or /Справочник/Kontragent',
				description: 'Path relative to the Base URL',
			},
			{
				displayName: 'Query Parameters',
				name: 'rawQueryParams',
				placeholder: 'Add Parameter',
				description: 'Query string parameters',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				default: {},
				displayOptions: { show: { operation: ['rawRequest'] } },
				options: [
					{
						name: 'params',
						displayName: 'Parameters',
						values: [
							{
								displayName: 'Key',
								name: 'key',
								type: 'string',
								default: '',
								description: 'Parameter name, for example page, pageSize, count, start or end',
							},
							{
								displayName: 'Value',
								name: 'value',
								type: 'string',
								default: '',
								description: 'Parameter value',
							},
						],
					},
				],
			},

			{
				displayName: 'Watch Page Size',
				name: 'watchPageSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 200 },
				default: 50,
				displayOptions: { show: { operation: ['watchDocuments'] } },
				description: 'Records per request while checking; all pages are read',
			},
			{
				displayName: 'Lookback Minutes',
				name: 'lookbackMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 5,
				displayOptions: { show: { operation: ['watchDocuments'] } },
				description:
					'How far back the first check looks. Later checks continue from the previous one.',
			},
			{
				displayName: 'Silent on Error',
				name: 'silentOnError',
				type: 'boolean',
				default: true,
				displayOptions: { show: { operation: ['watchDocuments', 'watchMetadata'] } },
				description:
					'Whether to return a no_change item instead of failing when the request errors',
			},

			{
				displayName: 'Objects',
				name: 'entities',
				placeholder: 'Add Object',
				description: 'The 1C objects to read',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true, sortable: false },
				default: {},
				displayOptions: { show: { operation: ['batchRead'] } },
				options: [
					{
						name: 'entity',
						displayName: 'Object',
						values: [
							{
								displayName: 'Label',
								name: 'label',
								type: 'string',
								default: '',
								description: 'Label added to the records of this object',
							},
							{
								displayName: 'Max Pages',
								name: 'maxPages',
								type: 'number',
								default: 1,
								description: 'How many pages to read at most',
							},
							{
								displayName: 'Object',
								name: 'entityPath',
								type: 'resourceLocator',
								default: { mode: 'list', value: '' },
								required: true,
								modes: [
									{
										displayName: 'From List',
										name: 'list',
										type: 'list',
										placeholder: 'Search for an object...',
										typeOptions: {
											searchListMethod: 'getEntityTypes',
											searchable: true,
											searchFilterRequired: false,
										},
									},
									{
										displayName: 'By Path',
										name: 'name',
										type: 'string',
										placeholder: 'e.g. /Справочник/Kontragent',
									},
								],
							},
							{
								displayName: 'Page Size',
								name: 'pageSize',
								type: 'number',
								default: 50,
								description: 'Records per page for this object',
							},
							{
								displayName: 'Start Date',
								name: 'start',
								type: 'dateTime',
								default: '',
								description: 'Return records dated on or after this moment',
							},
						],
					},
				],
			},
			{
				displayName: 'Continue on Object Error',
				name: 'continueOnError',
				type: 'boolean',
				default: true,
				displayOptions: { show: { operation: ['batchRead'] } },
				description: 'Whether to keep reading the other objects when one fails',
			},
		],
	};

	methods = {
		listSearch: { getEntityTypes },
		loadOptions: { getEntityFields },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const operation = this.getNodeParameter('operation', 0) as string;

		if (operation === 'watchMetadata' || operation === 'watchDocuments') {
			try {
				const watch = operation === 'watchMetadata' ? watchMetadataChanges : watchDocumentChanges;
				const rows = await watch.call(this);
				return [rows.map((json) => ({ json, pairedItem: { item: 0 } }))];
			} catch (error) {
				if (this.getNodeParameter('silentOnError', 0, true) as boolean) {
					const json = { _status: 'no_change', _reason: (error as Error).message };
					return [[{ json, pairedItem: { item: 0 } }]];
				}
				throw new NodeOperationError(this.getNode(), error as Error);
			}
		}

		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const rows = await runOperation.call(this, operation, i);
				for (const json of rows) returnData.push({ json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

function toRows(response: unknown): IDataObject[] {
	const data = (response as { data?: unknown })?.data ?? response;
	return (Array.isArray(data) ? data : [data]) as IDataObject[];
}

function requireEntityPath(this: IExecuteFunctions, i: number): string {
	const entityPath = extractEntityPath(this.getNodeParameter('entityPath', i));
	if (!entityPath)
		throw new NodeOperationError(this.getNode(), 'No 1C object is selected', { itemIndex: i });
	return entityPath;
}

function dateFilter(this: IExecuteFunctions, start: string, end: string): IDataObject {
	const qs: IDataObject = {};
	if (start) qs.start = toOneCDateTime(start, this.getTimezone());
	if (end) qs.end = toOneCDateTime(end, this.getTimezone());
	return qs;
}

async function runOperation(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject[]> {
	if (operation === 'getMetadata') {
		return toRows(await oneCApiRequest.call(this, 'GET', '/GetMetadata'));
	}

	if (operation === 'getEntities') {
		const entityPath = requireEntityPath.call(this, i);
		const qs = dateFilter.call(
			this,
			this.getNodeParameter('start', i, '') as string,
			this.getNodeParameter('end', i, '') as string,
		);

		if (this.getNodeParameter('returnAll', i, false) as boolean) {
			return await fetchPages.call(this, entityPath, { ...qs, pageSize: '200' }, 10000);
		}

		qs.page = String(this.getNodeParameter('page', i, 1));
		qs.pageSize = String(this.getNodeParameter('pageSize', i, 20));
		return toRows(await oneCApiRequest.call(this, 'GET', entityPath, qs));
	}

	if (operation === 'getCount') {
		const entityPath = requireEntityPath.call(this, i);
		return [(await oneCApiRequest.call(this, 'GET', entityPath, { count: 'TRUE' })) as IDataObject];
	}

	if (operation === 'getEntitySchema') {
		const entityPath = requireEntityPath.call(this, i);
		const sampleSize = (this.getNodeParameter('schemaSampleSize', i, 1) as number) || 1;
		const response = (await oneCApiRequest.call(this, 'GET', entityPath, {
			pageSize: String(Math.min(sampleSize, 5)),
			page: '1',
		})) as { meta?: { total: number }; data?: IDataObject[] };
		const records = response?.data ?? [];
		const total = response?.meta?.total ?? 0;

		if (records.length === 0) {
			return [
				{ _message: 'The object has no records, so its structure is unknown.', _total: total },
			];
		}

		const schema: IDataObject = {};
		for (const record of records) {
			for (const [key, value] of Object.entries(record)) {
				if (!(key in schema)) schema[key] = { type: typeof value, example: value };
			}
		}
		return [
			{
				_entity: entityPath,
				_totalRecords: total,
				_sampleCount: records.length,
				_schema: schema,
				_sampleRecords: records,
			},
		];
	}

	if (operation === 'createOrUpdate') {
		const entityPath = requireEntityPath.call(this, i);
		let body: IDataObject = {};

		if ((this.getNodeParameter('inputMode', i, 'fieldsMode') as string) === 'fieldsMode') {
			const fields = this.getNodeParameter('fields.field', i, []) as Array<{
				name: string;
				value: string;
			}>;
			for (const field of fields) {
				if (field.name) body[field.name] = field.value;
			}
			if (Object.keys(body).length === 0) {
				throw new NodeOperationError(this.getNode(), 'Add at least one field', { itemIndex: i });
			}
		} else {
			const raw = this.getNodeParameter('jsonBody', i, '{}') as string | IDataObject;
			try {
				body = typeof raw === 'string' ? (JSON.parse(raw) as IDataObject) : raw;
			} catch {
				throw new NodeOperationError(this.getNode(), 'JSON Body is not valid JSON', {
					itemIndex: i,
				});
			}
		}

		const response = await oneCApiRequest.call(this, 'POST', entityPath, {}, body);
		return [{ _entity: entityPath, _operation: 'createOrUpdate', _result: response }];
	}

	if (operation === 'rawRequest') {
		const rawUrl = this.getNodeParameter('rawUrl', i, '') as string;
		if (!rawUrl)
			throw new NodeOperationError(this.getNode(), 'URL Path is empty', { itemIndex: i });

		const qs: IDataObject = {};
		const params = this.getNodeParameter('rawQueryParams.params', i, []) as IDataObject[];
		for (const param of params) {
			if (param.key) qs[param.key as string] = param.value;
		}
		return toRows(await oneCApiRequest.call(this, 'GET', rawUrl, qs));
	}

	if (operation === 'batchRead') {
		return [await readBatch.call(this, i)];
	}

	throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, { itemIndex: i });
}

async function readBatch(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const continueOnError = this.getNodeParameter('continueOnError', i, true) as boolean;
	const entities = this.getNodeParameter('entities.entity', i, []) as Array<{
		entityPath: unknown;
		pageSize?: number;
		maxPages?: number;
		start?: string;
		label?: string;
	}>;
	if (entities.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Add at least one object', { itemIndex: i });
	}

	const results: IDataObject[] = [];
	const errors: IDataObject[] = [];

	for (const entity of entities) {
		const entityPath = extractEntityPath(entity.entityPath);
		const label = entity.label || entityPath.split('/').pop() || entityPath;

		try {
			if (!entityPath) throw new NodeOperationError(this.getNode(), 'No 1C object is selected');
			const qs = dateFilter.call(this, entity.start ?? '', '');
			qs.pageSize = String(entity.pageSize || 50);
			const records = await fetchPages.call(this, entityPath, qs, entity.maxPages || 1);
			const data = records.map((record) => ({
				...record,
				_batchLabel: label,
				_batchEntity: entityPath,
			}));
			results.push({ entity: entityPath, label, count: data.length, data });
		} catch (error) {
			if (!continueOnError)
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			errors.push({ entity: entityPath, label, error: (error as Error).message });
		}
	}

	return {
		batchSize: entities.length,
		successfulCount: results.length,
		errorCount: errors.length,
		results,
		...(errors.length > 0 ? { errors } : {}),
	};
}

async function watchMetadataChanges(this: IExecuteFunctions): Promise<IDataObject[]> {
	const staticData = this.getWorkflowStaticData('node');
	const metadata = (await oneCApiRequest.call(this, 'GET', '/GetMetadata')) as MetadataItem[];
	const current = metadata.map(metadataKey).sort();
	const previous = staticData.lastKeys as string[] | undefined;
	staticData.lastKeys = current;

	// Versions before 1.0.0 stored a string here; treat that as a first run.
	if (!Array.isArray(previous)) {
		return [
			{ _status: 'initialized', _message: 'Metadata saved for comparison', count: current.length },
		];
	}

	const { added, removed } = diffKeys(previous, current);
	const results: IDataObject[] = [];
	if (added.length > 0) {
		const addedKeys = new Set(added);
		const items = metadata.filter((item) => addedKeys.has(metadataKey(item)));
		results.push({ changeType: 'added', items, count: items.length });
	}
	if (removed.length > 0) {
		const items = removed.map((key) => {
			const [tip, ad] = key.split('|');
			return { tip, ad };
		});
		results.push({ changeType: 'removed', items, count: items.length });
	}

	return results.length > 0 ? results : [{ _status: 'no_change', count: current.length }];
}

async function watchDocumentChanges(this: IExecuteFunctions): Promise<IDataObject[]> {
	const entityPath = requireEntityPath.call(this, 0);
	const pageSize = (this.getNodeParameter('watchPageSize', 0) as number) || 50;
	const lookbackMinutes = (this.getNodeParameter('lookbackMinutes', 0) as number) || 5;
	const staticData = this.getWorkflowStaticData('node');
	const now = new Date();
	const since =
		(staticData.lastChecked as string) ||
		new Date(now.getTime() - lookbackMinutes * 60 * 1000).toISOString();

	const records = await fetchPages.call(
		this,
		entityPath,
		{ ...dateFilter.call(this, since, ''), pageSize: String(pageSize) },
		1000,
	);
	// Saved only after a successful read, so a failed check is repeated next time.
	staticData.lastChecked = now.toISOString();

	const detectedAt = now.toISOString();
	if (records.length === 0) {
		return [{ _status: 'no_change', _checkedAt: detectedAt, _entityPath: entityPath }];
	}
	return records.map((record) => ({ ...record, _detectedAt: detectedAt, _entityPath: entityPath }));
}
