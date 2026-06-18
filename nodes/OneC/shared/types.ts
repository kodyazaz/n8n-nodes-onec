export interface IOneCMetadata {
	tip: string;
	ad: string;
	sinonim: string;
}

export interface IOneCMeta {
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
	count: number;
}

export interface IOneCResponse<T = Record<string, unknown>> {
	meta: IOneCMeta;
	data: T[];
}
