export type MetadataItem = { tip: string; ad: string; sinonim?: string };

export function extractEntityPath(raw: unknown): string {
	if (typeof raw === 'string') return raw;
	if (raw && typeof raw === 'object' && 'value' in raw) {
		return String((raw as { value: unknown }).value ?? '');
	}
	return '';
}

/**
 * 1C reads query dates as `YYYY-MM-DDTHH:mm:ss` in its own local time.
 * Values carrying `Z` or an offset are converted to the given time zone first.
 */
export function toOneCDateTime(value: string, timeZone: string): string {
	const text = value.trim();
	if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T00:00:00`;
	if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return text.slice(0, 19);

	const parts: Record<string, string> = {};
	const formatter = new Intl.DateTimeFormat('en-GB', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	});
	for (const part of formatter.formatToParts(new Date(text))) parts[part.type] = part.value;
	return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

export function metadataKey(item: { tip?: unknown; ad?: unknown }): string {
	return `${String(item.tip)}|${String(item.ad)}`;
}

export function diffKeys(previous: string[], current: string[]) {
	const before = new Set(previous);
	const after = new Set(current);
	return {
		added: current.filter((key) => !before.has(key)),
		removed: previous.filter((key) => !after.has(key)),
	};
}
