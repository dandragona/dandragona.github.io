// A date without a time is read as UTC, so every build machine shows the same day.
export function parseDate(value: string | Date): Date {
	return new Date(value);
}

export function formatDate(date: Date): string {
	return date.toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC',
	});
}

// Estimates reading time from a post's source at 220 words per minute. Skips
// frontmatter, imports, components, and math.
export function readingMinutes(source: string): number {
	const prose = source
		.replace(/^---[\s\S]*?\n---/, '')
		.replace(/^import .*$/gm, '')
		.replace(/<[^>]*>/g, '')
		.replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, '');
	const words = prose.match(/[A-Za-z0-9]\S*/g)?.length ?? 0;
	return Math.max(1, Math.round(words / 220));
}
