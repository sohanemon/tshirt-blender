# tshirt-blender

Composite artwork onto t-shirt photos with fabric-aware shading and
displacement. Built with Bun, Commander and [sharp](https://sharp.pixelplumbing.com/).

Three commands:

- `overlay` — drop a design onto a shirt photo, no setup needed. The print area
  is a fixed chest rectangle, the design follows the fabric folds and picks up
  the fabric shading.
- `gen` — generate images in bulk from a prompt file, via Cloudflare Workers AI.
- `remove-bg` — remove image backgrounds with rembg and save transparent PNGs.

## Usage

```sh
# Run locally
bun src/cli.ts --help

# Single design
bun src/cli.ts overlay \
  --shirt src/assets/black-tshirt.png \
  --design src/assets/designs/design-a.png \
  --out out/mockups/design-a.jpg

# Batch a folder, two color variants
bun src/cli.ts overlay \
  --shirt src/assets/black-tshirt.png \
  --design src/assets/designs \
  --out out/mockups \
  --color '#ff0000' --color '#1f2937'
```

## `gen`

Reads `CF_ACCOUNT_ID` and `CF_API_TOKEN` (or `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN`). Each line of the prompt file becomes one JPEG.
Blank lines and `#` comments are skipped. `slug: prompt` sets the filename.
Style prompts live in `src/styles/<style-name>.md`. Use
`style-name: artwork concept` to apply one; the filename is derived from the
concept.

```sh
bun src/cli.ts gen \
  --prompts prompts.example.txt \
  --out out/images
```

| Option | Default | Meaning |
| --- | --- | --- |
| `--prompts <path>` | required | Prompt file, one prompt per line |
| `--out <dir>` | `out/images` | Output folder |
| `--model <id>` | `@cf/black-forest-labs/flux-2-klein-4b` | Workers AI model |
| `--concurrency <n>` | `2` | Parallel requests |
| `--force` | off | Overwrite existing files |

The default FLUX.2 [klein] 4B request sends `prompt` as multipart form data to
`/accounts/$CF_ACCOUNT_ID/ai/run/@cf/black-forest-labs/flux-2-klein-4b`.
The JPEG bytes are `result.image`. Existing files are skipped unless
`--force` is set. A failed line does not stop the rest of the file.

Before each request, `gen` adds a fixed T-shirt art direction to the prompt:
one centered, complete graphic with a clean silhouette, generous margins, and
a uniform background intended to make background removal easier. Edit
`PRINT_ART_BACKGROUND_COLOR` in `src/lib/utils/image-gen.ts` to choose the
background description. New artwork uses chroma-key green to help background
removal preserve black outlines and ink details. The concept leads the prompt,
followed by an optional style direction and concise print-art guidance. The
combined prompt is limited to 2048 characters. Regenerate existing images with
`--force` to apply the new background.

Available styles include `woodcut`, `mascot`, `geometric`, `woodblock`,
`retro`, and `retro-text`. `prompts.example.txt` has T-shirt-focused examples;
each style is written for bold shapes, limited colors, and details that remain
readable at print size.

## `remove-bg`

Uses a chroma key for images whose border is predominantly the configured green
(`#00FF00`), with a soft edge and green despill. Other images fall back to the
`rembg` CLI installed through `mise.toml`: single-image processing uses
`birefnet-general`, and folder batches use `isnet-general-use`.

```sh
# Writes photo.out.png beside photo.jpg
bun src/cli.ts remove-bg --input photo.jpg

# Writes one PNG per supported image under photos.out/
bun src/cli.ts remove-bg --input photos/

# Choose the output location explicitly
bun src/cli.ts remove-bg --input photos/ --out out/transparent/
```

| Option | Default | Meaning |
| --- | --- | --- |
| `--input <path>` | required | Image file or folder of images |
| `--out <path>` | derived from input | PNG path for one image, or output folder for a batch |
| `--force` | off | Overwrite existing outputs |

Inputs are preserved. Folder batches accept JPG, PNG, and WebP images and
preserve subfolders in the output. Existing outputs are skipped unless
`--force` is provided. Use `--force` to regenerate outputs created before the
chroma-key path was added.

## `overlay`

The shirt photo should be a transparent-background PNG; the design is a
transparent PNG (or a folder of PNG/WebP files to batch).

| Option | Default | Meaning |
| --- | --- | --- |
| `--shirt <path>` | required | T-shirt photo with a transparent background |
| `--design <path>` | required | Design image, or a folder of PNG/WebP designs |
| `--out <path>` | required | Output file (single design) or output folder (batch) |
| `--color <hex>` | none | Shirt color variant, repeatable |
| `--size <px>` | `2000` | Output size, square |
| `--opacity <n>` | `0.93` | Design opacity over the fabric |
| `--displace <px>` | `14` | Displacement along the fabric folds |
| `--shade <n>` | `6` | Fabric shading strength on the ink |
| `--box <l,t,w,h>` | `0.33,0.22,0.34,0.32` | Print area as fractions of the shirt image |

Batch output is named `<design>[-<colorhex>].jpg`. Recoloring a dark base shirt
looks fake, and a dark design on a dark shirt disappears — the command warns
about both.

### How the composite works

1. The shirt is loaded once and cached; the shading and displacement maps are
   derived from it and reused for every design.
2. **Shading** — greyscale + light blur, normalized on the 2/50/98 luminance
   percentiles of the visible fabric. A black shirt spans only a few luminance
   levels, so the range is stretched before use.
3. **Displacement** — greyscale + heavy blur, then central differences give the
   fabric slope. The design is sampled along that slope, so the print follows
   the folds.
4. **Blend** — the design is fit inside the print box (never stretched),
   sampled with premultiplied alpha (no halo), shaded by the fabric, then
   alpha-blended onto the shirt and clipped to its silhouette.
5. **Export** — resized to a square, flattened on white, JPEG quality 88.

## Global install

```sh
bun install -g .
# or link for development
bun link
```

```sh
tshirt-blender overlay --shirt shirt.png --design art.png --out out.jpg
```

## Using it as a library

```ts
import { compositeOverlayOntoShirt, loadShirtMaps } from 'tshirt-blender';

const maps = await loadShirtMaps('shirt.png');
const { data } = await compositeOverlayOntoShirt({
  designPath: 'art.png',
  maps,
  options: {
    size: 2000,
    opacity: 0.93,
    displace: 14,
    shade: 6,
    box: { left: 0.33, top: 0.22, width: 0.34, height: 0.32 },
  },
});
```

## Development

```sh
bun run dev       # watch build
bun run build     # bundle to dist/
bun run typecheck # tsc --noEmit
bun run lint      # biome
bun run test:run  # vitest
```
