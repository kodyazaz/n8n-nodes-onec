import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';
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
		subtitle: '={{ $parameter["operation"] === "getMetadata" ? "Metadata Əldə Et" : $parameter["operation"] === "getEntities" ? "Məlumatları Oxu" : $parameter["operation"] === "getCount" ? "Sayını Öyrən" : $parameter["operation"] === "getEntitySchema" ? "JSON Strukturunu Öyrən" : $parameter["operation"] === "createOrUpdate" ? "Yarat / Yenilə" : $parameter["operation"] === "rawRequest" ? "Xüsusi Sorğu (Raw)" : $parameter["operation"] === "watchDocuments" ? "Yeni Sənədləri İzlə" : $parameter["operation"] === "watchMetadata" ? "Metadata Dəyişikliklərini İzlə" : $parameter["operation"] === "batchRead" ? "Çoxlu Obyekt Oxu (Batch)" : $parameter["operation"] }}',
		description: '1C:Enterprise serveri ilə işləmək üçün vahid node — kəşf, oxu, izləmə, yazma və toplu emal',
		defaults: { name: '1C Kodyaz' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'oneCApi', required: true }],
		properties: [
			{
				displayName: 'Əməliyyat',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Metadata Əldə Et',
						value: 'getMetadata',
						action: '1C bazasındakı bütün obyekt tiplərini kəşf et',
						description: '1C bazasındakı bütün aktiv Soraqça, Sənəd, Məlumat Reyestri və Yığım Reyestrlərini siyahı şəklində qaytarır',
					},
					{
						name: 'Məlumatları Oxu',
						value: 'getEntities',
						action: 'Seçilmiş 1C obyektinin məlumatlarını oxu',
						description: 'Səhifələmə və tarix filteri ilə seçilmiş 1C obyektinin (Soraqça, Sənəd, Reyestr) məlumatlarını oxuyur',
					},
					{
						name: 'Sayını Öyrən',
						value: 'getCount',
						action: 'Seçilmiş 1C obyektindəki ümumi element sayını qaytar',
						description: 'Seçilmiş 1C obyektinin yalnız ümumi element sayını sürətli şəkildə qaytarır (data yüklənmir)',
					},
					{
						name: 'JSON Strukturunu Öyrən',
						value: 'getEntitySchema',
						action: 'Seçilmiş obyektin JSON sahə strukturunu göstər',
						description: 'Seçilmiş 1C obyektindən ilk qeydi oxuyaraq onun JSON sahə adlarını nümunə dəyərlərlə birlikdə qaytarır. POST body hazırlamaq üçün istifadə olunur.',
					},
					{
						name: 'Yarat / Yenilə',
						value: 'createOrUpdate',
						action: '1C obyektini yarat və ya yenilə (POST)',
						description: 'POST sorğusu ilə 1C-də yeni soraqça elementi yaradır və ya mövcud elementi yeniləyir, yeni sənəd yaradır. JSON body strukturu üçün əvvəlcə JSON Strukturunu Öyrən əməliyyatını istifadə edin.',
					},
					{
						name: 'Xüsusi Sorğu (Raw Request)',
						value: 'rawRequest',
						action: '1C API-ə xüsusi GET sorğusu göndər',
						description: 'İstənilən 1C API endpointinə xüsusi URL və query parametrləri ilə GET sorğusu göndərmək üçün',
					},
					{
						name: 'Yeni Sənədləri İzlə',
						value: 'watchDocuments',
						action: 'Seçilmiş sənəd tipində son yoxlamadan sonra yaranan yeni qeydləri tap',
						description: 'Seçilmiş sənəd tipində son yoxlamadan sonra yaranan yeni qeydləri aşkarlayır. Schedule Trigger ilə birlikdə istifadə olunur.',
					},
					{
						name: 'Metadata Dəyişikliklərini İzlə',
						value: 'watchMetadata',
						action: '1C bazasında yeni/silinmiş obyekt tiplərini aşkarla',
						description: '1C bazasındakı metadata dəyişikliklərini izləyir — yeni və ya silinmiş obyekt tiplərini aşkarlayır. Schedule Trigger ilə birlikdə istifadə olunur.',
					},
					{
						name: 'Çoxlu Obyekt Oxu (Batch)',
						value: 'batchRead',
						action: 'Birdən çox 1C obyektini ardıcıl oxuyub vahid nəticədə birləşdir',
						description: 'Birdən çox 1C obyektini ardıcıl oxuyur, hər obyektə etiket əlavə edir və nəticələri vahid çıxışda birləşdirir',
					},
				],
				default: 'getMetadata',
			},

			// --- Entity Path (resourceLocator) ---
			{
				displayName: 'Obyekt',
				name: 'entityPath',
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						operation: ['getEntities', 'getCount', 'getEntitySchema', 'createOrUpdate', 'watchDocuments'],
					},
				},
				description: '1C obyektini seçin. Məs: Справочник/Kontragent, Документ/AlışSənədi.',
				modes: [
					{
						displayName: 'Siyahıdan Seç',
						name: 'list',
						type: 'list',
						placeholder: 'Obyekt axtar...',
						typeOptions: { searchListMethod: 'getEntityTypes', searchable: true, searchFilterRequired: false },
						hint: 'Metadata-dan obyekt seçin. Axtarış üçün yazmağa başlayın',
					},
					{
						displayName: 'Manual Daxil Et',
						name: 'name',
						type: 'string',
						placeholder: 'Məs: /Справочник/Kontragent',
						validation: [{
							type: 'regex',
							properties: {
								regex: '^(/?[А-Яа-яA-Za-zƏəĞğİıÖöŞşÜüÇç]+/[А-Яа-яA-Za-zƏəĞğİıÖöŞşÜüÇç]+)$',
								errorMessage: 'Format düzgün deyil. Nümunə: /Справочник/Kontragent və ya Справочник/Kontragent',
							},
						}],
					},
				],
			},

			// === GETENTITIES PARAMETRLƏRİ ===

			{
				displayName: 'Hamısını Qaytar',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Whether bütün nəticələr qaytarılsın, yoxsa yalnız limit daxilində',
			},
			{
				displayName: 'Səhifə',
				name: 'page',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				displayOptions: { show: { operation: ['getEntities'], returnAll: [false] } },
				description: 'Qaytarılacaq səhifə nömrəsi. İlk səhifə 1-dir.',
			},
			{
				displayName: 'Səhifə Ölçüsü',
				name: 'pageSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 200 },
				default: 20,
				displayOptions: { show: { operation: ['getEntities'], returnAll: [false] } },
				description: 'Hər səhifədəki element sayı. Maksimum 200.',
			},
			{
				displayName: 'Başlanğıc Tarix',
				name: 'start',
				type: 'dateTime',
				default: '',
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Sənədlər üçün başlanğıc tarix filteri (ISO format: 2024-01-01). Boş buraxılsa filter tətbiq olunmur.',
			},
			{
				displayName: 'Bitmə Tarixi',
				name: 'end',
				type: 'dateTime',
				default: '',
				displayOptions: { show: { operation: ['getEntities'] } },
				description: 'Sənədlər üçün bitmə tarix filteri (ISO format: 2024-12-31). Boş buraxılsa filter tətbiq olunmur.',
			},

			// === GET ENTITY SCHEMA PARAMETRLƏRİ ===

			{
				displayName: 'Nümunə Sayı',
				name: 'schemaSampleSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5 },
				default: 1,
				displayOptions: { show: { operation: ['getEntitySchema'] } },
				description: 'Strukturunu öyrənmək üçün neçə qeyd oxunsun. Daha çox qeyd daha yaxşı nümunə verər.',
			},

			// === CREATE OR UPDATE PARAMETRLƏRİ ===

			{
				displayName: 'Giriş Üsulu',
				name: 'inputMode',
				type: 'options',
				options: [
					{ name: 'Sahə-Sahə Doldur', value: 'fieldsMode', description: 'Obyektin sahələri avtomatik kəşf edilir, dropdown-dan seçib dəyər daxil edirsiniz' },
					{ name: 'Manual JSON', value: 'manualJson', description: 'JSON-u özünüz yazırsınız' },
				],
				default: 'fieldsMode',
				displayOptions: { show: { operation: ['createOrUpdate'] } },
				description: 'Məlumatı necə daxil etmək istəyirsiniz? Sahə-Sahə Doldur — sistem obyektin strukturunu avtomatik öyrənib sahə adlarını təklif edir.',
			},
			{
				displayName: 'Sahələr',
				name: 'fields',
				placeholder: 'Sahə Əlavə Et',
				description: '1C-yə göndəriləcək sahə-dəyər cütləri. Sistem obyektin JSON strukturundan sahə adlarını avtomatik təklif edir.',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				default: {},
				displayOptions: { show: { operation: ['createOrUpdate'], inputMode: ['fieldsMode'] } },
				options: [{
					name: 'field',
					displayName: 'Sahə',
					values: [
						{
							displayName: 'Sahə Adı',
							name: 'name',
							type: 'options',
							typeOptions: {
								loadOptionsMethod: 'getEntityFields',
								loadOptionsDependsOn: ['entityPath'],
							},
							default: '',
							description: '1C obyektinin JSON sahə adı. Entity seçdikdən sonra avtomatik doldurulur.',
						},
						{
							displayName: 'Dəyər',
							name: 'value',
							type: 'string',
							default: '',
							description: 'Bu sahə üçün dəyər. Məs: "Yeni Məhsul", "001", "2026-06-17"',
						},
					],
				}],
			},
			{
				displayName: 'JSON Body',
				name: 'jsonBody',
				type: 'json',
				default: '{}',
				required: true,
				displayOptions: { show: { operation: ['createOrUpdate'], inputMode: ['manualJson'] } },
				description: '1C-yə göndəriləcək JSON məlumat. Məs: {"Наименование": "Yeni Məhsul", "Код": "001"}',
			},

			// === RAW REQUEST PARAMETRLƏRİ ===

			{
				displayName: 'URL Yolu',
				name: 'rawUrl',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['rawRequest'] } },
				placeholder: '/GetMetadata və ya /Справочник/Kontragent',
				description: 'Endpoint URL-i. Məs: /GetMetadata, /Справочник/Kontragent, /Документ/AlışSənədi.',
			},
			{
				displayName: 'Query Parametrləri',
				name: 'rawQueryParams',
				placeholder: 'Parametr Əlavə Et',
				description: 'Sorğuya əlavə olunacaq query parametrləri (key=value)',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				default: {},
				displayOptions: { show: { operation: ['rawRequest'] } },
				options: [{
					name: 'params',
					displayName: 'Parametrlər',
					values: [
						{
							displayName: 'Açar',
							name: 'key',
							type: 'string',
							default: '',
							description: 'Parametr adı. Məs: page, pageSize, count, start, end.',
						},
						{
							displayName: 'Dəyər',
							name: 'value',
							type: 'string',
							default: '',
							description: 'Parametr dəyəri. Məs: 1, 20, TRUE, 2024-01-01.',
						},
					],
				}],
			},

			// === WATCH PARAMETRLƏRİ ===

			{
				displayName: 'Səhifə Ölçüsü (İzləmə)',
				name: 'watchPageSize',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 200 },
				default: 50,
				displayOptions: { show: { operation: ['watchDocuments'] } },
				description: 'Hər yoxlamada maksimum neçə qeyd yoxlanılacaq',
			},
			{
				displayName: 'Geriyə Baxma Müddəti (dəqiqə)',
				name: 'lookbackMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 5,
				displayOptions: { show: { operation: ['watchDocuments'] } },
				description: 'Son neçə dəqiqəni yoxlasın. Schedule Trigger intervalı ilə eyni qoyun.',
			},
			{
				displayName: 'Xəta Olduqda Boş Çıxış',
				name: 'silentOnError',
				type: 'boolean',
				default: true,
				displayOptions: { show: { operation: ['watchDocuments', 'watchMetadata'] } },
				description: 'Whether API xətası baş verdikdə boş nəticə qaytarılsın (iş axını dayanmır)',
			},

			// === BATCH PARAMETRLƏRİ ===

			{
				displayName: 'Obyektlər',
				name: 'entities',
				placeholder: 'Obyekt Əlavə Et',
				description: 'Oxunacaq 1C obyektlərinin siyahısı',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true, sortable: false },
				default: {},
				displayOptions: { show: { operation: ['batchRead'] } },
				options: [{
					name: 'entity',
					displayName: 'Obyekt',
					values: [
						{
							displayName: 'Obyekt',
							name: 'entityPath',
							type: 'resourceLocator',
							default: { mode: 'list', value: '' },
							required: true,
							modes: [
								{
									displayName: 'Siyahıdan Seç',
									name: 'list',
									type: 'list',
									placeholder: 'Obyekt axtar...',
									typeOptions: { searchListMethod: 'getEntityTypes', searchable: true, searchFilterRequired: false },
								},
								{
									displayName: 'Manual Daxil Et',
									name: 'name',
									type: 'string',
									placeholder: 'Məs: /Справочник/Kontragent',
								},
							],
						},
						{
							displayName: 'Etiket',
							name: 'label',
							type: 'string',
							default: '',
							description: 'Nəticədə bu obyektin məlumatlarını tanımaq üçün etiket. Məs: kontragentlər, satışlar',
						},
						{
							displayName: 'Səhifə Ölçüsü',
							name: 'pageSize',
							type: 'number',
							default: 50,
							description: 'Bu obyekt üçün səhifə ölçüsü',
						},
						{
							displayName: 'Maksimum Səhifə',
							name: 'maxPages',
							type: 'number',
							default: 1,
							description: 'Maksimum oxunacaq səhifə sayı (1 = yalnız ilk səhifə)',
						},
						{
							displayName: 'Başlanğıc Tarix',
							name: 'start',
							type: 'dateTime',
							default: '',
							description: 'Sənədlər üçün başlanğıc tarix filteri',
						},
					],
				}],
			},
			{
				displayName: 'Xəta Olduqda Davam Et',
				name: 'continueOnError',
				type: 'boolean',
				default: true,
				displayOptions: { show: { operation: ['batchRead'] } },
				description: 'Whether xəta olduqda digər obyektlərin oxunmasına davam edilsin',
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

		// ==========================================
		// === GETMETADATA ===
		// ==========================================
		if (operation === 'getMetadata') {
			const metadata = await oneCApiRequest.call(this, 'GET', '/GetMetadata');
			return [metadata.map((item: IDataObject) => ({ json: item }))];
		}

		// ==========================================
		// === GETENTITIES ===
		// ==========================================
		if (operation === 'getEntities') {
			const entityPath = extractEntityPath(this.getNodeParameter('entityPath', 0));
			if (!entityPath) throw new NodeOperationError(this.getNode(), 'Obyekt seçilməyib');

			const returnAll = this.getNodeParameter('returnAll', 0, false) as boolean;
			const pageSize = this.getNodeParameter('pageSize', 0, 20) as number;
			const startDate = this.getNodeParameter('start', 0, '') as string;
			const endDate = this.getNodeParameter('end', 0, '') as string;
			const qs: IDataObject = {};

			if (returnAll) {
				qs.pageSize = '200';
				const MAX_PAGES = 10000;
					const MAX_RECORDS = 50000;
				let page = 1;
				const allData: IDataObject[] = [];
				while (page <= MAX_PAGES) {
					qs.page = String(page);
					if (startDate) qs.start = startDate;
					if (endDate) qs.end = endDate;
					const response = (await oneCApiRequest.call(this, 'GET', entityPath, qs)) as {
						meta: { total: number; page: number; totalPages: number };
						data: IDataObject[];
					};
					const data = response?.data || [];
						if (allData.length > MAX_RECORDS) {
							throw new NodeOperationError(this.getNode(), `returnAll ${MAX_RECORDS.toLocaleString()} qeydi aşdı (cəmi: ${allData.length.toLocaleString()}). Zəhmət olmasa page/pageSize parametrləri ilə manual səhifələmə istifadə edin.`);
						}
					allData.push(...data);
					const meta = response?.meta;
					if (!meta || meta.page >= meta.totalPages) break;
					page++;
				}
				if (page > MAX_PAGES) {
					throw new NodeOperationError(this.getNode(), `Maksimum səhifə limitinə çatıldı (${MAX_PAGES}). API-dən gələn pagination məlumatları uyğunsuz ola bilər.`);
				}
				return [allData.map((item) => ({ json: item }))];
			}

			const page = this.getNodeParameter('page', 0, 1) as number;
			qs.page = String(page);
			qs.pageSize = String(pageSize);
			if (startDate) qs.start = startDate;
			if (endDate) qs.end = endDate;
			const response = await oneCApiRequest.call(this, 'GET', entityPath, qs);
			const responseObj = response as { data?: IDataObject[] };
			const data = responseObj?.data || (Array.isArray(response) ? response : [response]);
			const resultData = Array.isArray(data) ? data : [data];
			return [resultData.map((item) => ({ json: item }))];
		}

		// ==========================================
		// === GETCOUNT ===
		// ==========================================
		if (operation === 'getCount') {
			const entityPath = extractEntityPath(this.getNodeParameter('entityPath', 0));
			if (!entityPath) throw new NodeOperationError(this.getNode(), 'Obyekt seçilməyib');
			const response = await oneCApiRequest.call(this, 'GET', entityPath, { count: 'TRUE' });
			return [[{ json: response as IDataObject }]];
		}

		// ==========================================
		// === GET ENTITY SCHEMA ===
		// ==========================================
		if (operation === 'getEntitySchema') {
			const entityPath = extractEntityPath(this.getNodeParameter('entityPath', 0));
			if (!entityPath) throw new NodeOperationError(this.getNode(), 'Obyekt seçilməyib');
			const sampleSize = (this.getNodeParameter('schemaSampleSize', 0, 1) as number) || 1;
			const response = (await oneCApiRequest.call(this, 'GET', entityPath, { pageSize: String(Math.min(sampleSize, 5)), page: '1' })) as {
				meta: { total: number };
				data: IDataObject[];
			};
			const records = response?.data || [];
			if (records.length === 0) {
				return [[{ json: { _message: 'Bu obyektdə heç bir qeyd yoxdur. Struktur müəyyən edilə bilmədi.', _total: response?.meta?.total || 0 } }]];
			}
			const schema: IDataObject = {};
			for (const record of records) {
				for (const key of Object.keys(record)) {
					if (!(key in schema)) {
						const val = record[key];
						schema[key] = { type: typeof val, example: val };
					}
				}
			}
			return [[{ json: { _entity: entityPath, _totalRecords: response?.meta?.total || 0, _sampleCount: records.length, _schema: schema, _sampleRecords: records } }]];
		}

		// ==========================================
		// === CREATE OR UPDATE ===
		// ==========================================
		if (operation === 'createOrUpdate') {
			const entityPath = extractEntityPath(this.getNodeParameter('entityPath', 0));
			if (!entityPath) throw new NodeOperationError(this.getNode(), 'Obyekt seçilməyib');

			const inputMode = this.getNodeParameter('inputMode', 0, 'fieldsMode') as string;
			let body: IDataObject;

			if (inputMode === 'fieldsMode') {
				const rawFields = this.getNodeParameter('fields.field', 0, []) as Array<{ name: string; value: string }>;
				body = {};
				for (const field of rawFields) {
					if (field.name) {
						body[field.name] = field.value;
					}
				}
				if (Object.keys(body).length === 0) {
					throw new NodeOperationError(this.getNode(), 'Heç bir sahə doldurulmayıb. +Sahə Əlavə Et düyməsi ilə ən azı bir sahə əlavə edin.');
				}
			} else {
				const rawBody = this.getNodeParameter('jsonBody', 0, '{}') as string;
				try { body = JSON.parse(rawBody) as IDataObject; }
				catch { throw new NodeOperationError(this.getNode(), 'JSON Body düzgün formatda deyil.'); }
			}

			const response = await oneCApiRequest.call(this, 'POST', entityPath, {}, body);
			return [[{ json: { _entity: entityPath, _operation: 'createOrUpdate', _result: response } }]];
		}

		// ==========================================
		// === RAW REQUEST ===
		// ==========================================
		if (operation === 'rawRequest') {
			const rawUrl = this.getNodeParameter('rawUrl', 0, '') as string;
			if (!rawUrl) throw new NodeOperationError(this.getNode(), 'URL yolu boş ola bilməz');

			const rawQueryParams = this.getNodeParameter('rawQueryParams', 0, {}) as IDataObject;
			const qs: IDataObject = {};
			const params = rawQueryParams?.params as IDataObject[] | undefined;
			if (params) {
				for (const param of params) {
					if (param.key) qs[param.key as string] = param.value;
				}
			}

			const response = await oneCApiRequest.call(this, 'GET', rawUrl, qs);
			const data = (response as { data?: IDataObject[] })?.data || response;
			const resultData = Array.isArray(data) ? data : [data];
			return [resultData.map((item) => ({ json: item }))];
		}

		// ==========================================
		// === WATCH METADATA ===
		// ==========================================
		if (operation === 'watchMetadata') {
			const silentOnError = this.getNodeParameter('silentOnError', 0, true) as boolean;
			try {
				const result = await watchMetadataChanges.call(this);
				return [result];
			} catch (error) {
				if (silentOnError) {
					return [[{ json: { _status: 'no_change', _reason: 'API error, silent mode' } as IDataObject }]];
				}
				throw new NodeOperationError(this.getNode(), ensureError(error));
			}
		}

		// ==========================================
		// === WATCH DOCUMENTS ===
		// ==========================================
		if (operation === 'watchDocuments') {
			const silentOnError = this.getNodeParameter('silentOnError', 0, true) as boolean;
			try {
				const result = await watchDocumentChanges.call(this);
				return [result];
			} catch (error) {
				if (silentOnError) {
					return [[{ json: { _status: 'no_change', _reason: 'API error, silent mode' } as IDataObject }]];
				}
				throw new NodeOperationError(this.getNode(), ensureError(error));
			}
		}

		// ==========================================
		// === BATCH READ ===
		// ==========================================
		if (operation === 'batchRead') {
			const returnData: INodeExecutionData[] = [];
			const continueOnError = this.getNodeParameter('continueOnError', 0, true) as boolean;

			for (let i = 0; i < items.length; i++) {
				const rawEntities = this.getNodeParameter('entities.entity', i, []) as Array<{
					entityPath: string | { __rl: boolean; value: string; mode: string };
					pageSize: number;
					maxPages: number;
					start: string;
					label: string;
				}>;

				if (!rawEntities || rawEntities.length === 0) {
					returnData.push({
						json: { error: 'Heç bir obyekt seçilməyib', batchSize: 0, results: [] },
						pairedItem: { item: i },
					});
					continue;
				}

				const batchResult: Array<{ entity: string; label: string; count: number; data: IDataObject[] }> = [];
				const errors: Array<{ entity: string; label: string; error: string }> = [];

				for (const rawEntity of rawEntities) {
					const entityPath: string = extractEntityPath(rawEntity.entityPath);
					let label: string = rawEntity.label;
					if (!label) label = entityPath.split('/').pop() || entityPath;
					if (!entityPath) {
						errors.push({ entity: '', label, error: 'Obyekt seçilməyib' });
						continue;
					}

					try {
						const pageSize = rawEntity.pageSize || 50;
						const maxPages = rawEntity.maxPages || 1;
						const startDate = rawEntity.start || '';
						let allData: IDataObject[] = [];
						let currentPage = 1;

						while (currentPage <= maxPages) {
							const qs: IDataObject = { pageSize: String(pageSize), page: String(currentPage) };
							if (startDate) qs.start = startDate;
							const response = (await oneCApiRequest.call(this, 'GET', entityPath, qs)) as {
								meta: { total: number; page: number; totalPages: number };
								data: IDataObject[];
							};
							const data = response?.data || [];
							allData = allData.concat(data);
							const meta = response?.meta;
							if (!meta || meta.page >= meta.totalPages) break;
							currentPage++;
						}

						const labeledData = allData.map((record) => ({ ...record, _batchLabel: label, _batchEntity: entityPath }));
						batchResult.push({ entity: entityPath, label, count: allData.length, data: labeledData });
					} catch (error) {
						const errMsg = error instanceof Error ? error.message : String(error);
						if (continueOnError) {
							errors.push({ entity: entityPath, label, error: errMsg });
						} else {
							throw new NodeOperationError(this.getNode(), ensureError(error), { itemIndex: i });
						}
					}
				}

				returnData.push({
					json: {
						batchSize: rawEntities.length,
						successfulCount: batchResult.length,
						errorCount: errors.length,
						results: batchResult,
						errors: errors.length > 0 ? errors : undefined,
					},
					pairedItem: { item: i },
				});
			}

			return [returnData];
		}

		throw new NodeOperationError(this.getNode(), `Naməlum əməliyyat: ${operation}`);
	}
}

// ==========================================
// === HELPER FUNKSİYALAR ===
// ==========================================

function ensureError(err: unknown): Error {
	if (err instanceof Error) return err;
	return new Error(String(err));
}

function extractEntityPath(raw: unknown): string {
	if (typeof raw === 'string') return raw;
	if (raw && typeof raw === 'object' && 'value' in raw) {
		return (raw as { value: string }).value;
	}
	return '';
}

// ==========================================
// === WATCH FUNKSİYALARI ===
// ==========================================

async function watchMetadataChanges(this: IExecuteFunctions): Promise<INodeExecutionData[]> {
	const staticData = this.getWorkflowStaticData('node');
	const lastHash = (staticData.lastHash as string) || '';

	const metadata = (await oneCApiRequest.call(this, 'GET', '/GetMetadata')) as IDataObject[];
	const currentHash = JSON.stringify(metadata.map((m) => `${m.tip}|${m.ad}`).sort());

	if (!lastHash) {
		staticData.lastHash = currentHash;
		return [{ json: { _status: 'initialized', _message: 'İlk yoxlama — metadata yadda saxlanıldı', count: metadata.length } }];
	}

	if (lastHash === currentHash) {
		return [{ json: { _status: 'no_change', _message: 'Heç bir dəyişiklik yoxdur', count: metadata.length } }];
	}

	const prevKeys = (staticData.lastKeys as string) || '';
	const prevKeySet = new Set(prevKeys ? prevKeys.split('|') : []);
	const currKeySet = new Set(metadata.map((m) => `${m.tip}|${m.ad}`));

	const added = metadata.filter((m) => !prevKeySet.has(`${m.tip}|${m.ad}`));
	const removed = prevKeys ? currKeySet.size < prevKeySet.size + added.length : false;

	staticData.lastHash = currentHash;
	staticData.lastKeys = Array.from(currKeySet).join('|');

	const results: INodeExecutionData[] = [];
	if (added.length > 0) results.push({ json: { changeType: 'added', items: added, count: added.length } });
	if (removed) results.push({ json: { changeType: 'removed', _message: 'Bəzi obyektlər silinib' } });
	if (results.length === 0) results.push({ json: { _status: 'no_change', count: metadata.length } });

	return results;
}

async function watchDocumentChanges(this: IExecuteFunctions): Promise<INodeExecutionData[]> {
	const entityPath = extractEntityPath(this.getNodeParameter('entityPath', 0));
	if (!entityPath) return [{ json: { _status: 'error', _message: 'Obyekt seçilməyib' } }];

	const pageSize = (this.getNodeParameter('watchPageSize', 0) as number) || 50;
	const lookbackMinutes = (this.getNodeParameter('lookbackMinutes', 0) as number) || 5;
	const staticData = this.getWorkflowStaticData('node');
	const lastChecked = (staticData.lastChecked as string) || '';
	const now = new Date();

	let startDate: string;
	if (lastChecked) {
		startDate = lastChecked;
	} else {
		startDate = new Date(now.getTime() - lookbackMinutes * 60 * 1000).toISOString();
	}

	const response = (await oneCApiRequest.call(this, 'GET', entityPath, {
		pageSize: String(pageSize),
		page: '1',
		start: startDate,
	})) as { meta: { total: number; page: number; totalPages: number }; data: IDataObject[] };

	const records = response?.data || [];
	staticData.lastChecked = now.toISOString();

	if (records.length > 0) {
		return records.map((record) => ({ json: { ...record, _detectedAt: now.toISOString(), _entityPath: entityPath } }));
	}

	return [{ json: { _status: 'no_change', _message: 'Yeni qeyd yoxdur', _checkedAt: now.toISOString(), _entityPath: entityPath } }];
}
