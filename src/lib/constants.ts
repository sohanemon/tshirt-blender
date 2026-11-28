/** NOTE: Use FLUX.2 [klein] 4B for commercial use and fast generation. */
export const DEFAULT_FLUX_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';

/** Workers AI rejects prompts outside this length. */
export const PROMPT_MAX = 2048;

export const PRINT_ART_PROMPT_PREFIX =
	'An original T-shirt print illustration of ';

export const PRINT_ART_BACKGROUND_COLOR = 'chroma-key green (#00FF00)';

export const PRINT_ART_PROMPT_SUFFIX = ` Make the subject the clear focal point in a compact, balanced composition, centered with generous clear space around it. Use a bold, recognizable outer silhouette, crisp high-contrast shapes, and a limited, intentional palette with print-friendly detail. Keep fine marks sparse enough to remain clear at print size. Do not use ${PRINT_ART_BACKGROUND_COLOR} anywhere in the printed artwork. Present the artwork alone on a perfectly flat, uniform ${PRINT_ART_BACKGROUND_COLOR}.`;
