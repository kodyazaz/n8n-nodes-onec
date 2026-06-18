import type {
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
} from 'n8n-workflow';
import { oneCApiRequest } from '../shared/transport';

type MetadataItem = {
	tip: string;
	ad: string;
	sinonim: string;
};

// Metadata keşi — 5 dəqiqə TTL ilə, hər credential üçün ayrı
interface CacheEntry {
	data: MetadataItem[];
	timestamp: number;
}

const metadataCacheMap = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000; // 5 dəqiqə

async function getCacheKey(context: ILoadOptionsFunctions): Promise<string> {
	const credentials = await context.getCredentials('oneCApi');
	return (credentials.baseUrl as string) || '__default__';
}

export async function getEntityTypes(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	// Keşdən oxu və ya API çağır
	let metadata: MetadataItem[];

	const cacheKey = await getCacheKey(this);
	const cached = metadataCacheMap.get(cacheKey);

	if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
		metadata = cached.data;
	} else {
		metadata = await oneCApiRequest.call(this, 'GET', '/GetMetadata');
		metadataCacheMap.set(cacheKey, { data: metadata, timestamp: Date.now() });
	}

	let results = metadata;

	if (filter) {
		const lowerFilter = filter.toLowerCase();
		results = results.filter(
			(item) =>
				item.sinonim.toLowerCase().includes(lowerFilter) ||
				item.ad.toLowerCase().includes(lowerFilter) ||
				item.tip.toLowerCase().includes(lowerFilter),
		);
	}

	const mappedResults: INodeListSearchItems[] = results.map((item) => ({
		name: `${item.sinonim} (${item.tip})`,
		value: `/${encodeURIComponent(item.tip)}/${encodeURIComponent(item.ad)}`,
		description: `${item.tip} — ${item.ad}`,
	}));

	return { results: mappedResults };
}
