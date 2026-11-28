import sharp from 'sharp';

const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));

export async function keyGreenBackground(
	image: Buffer,
): Promise<Buffer | null> {
	const { data, info } = await sharp(image)
		.rotate()
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const rgba = Buffer.from(data);
	const { width, height } = info;
	const pixelCount = width * height;
	let visibleBorder = 0;
	let greenBorder = 0;

	const isGreen = (pixel: number) => {
		const offset = pixel * 4;
		const red = rgba[offset] ?? 0;
		const green = rgba[offset + 1] ?? 0;
		const blue = rgba[offset + 2] ?? 0;
		return green - Math.max(red, blue) > 50 && green > 80;
	};
	const countBorderPixel = (pixel: number) => {
		if ((rgba[pixel * 4 + 3] ?? 0) < 16) return;
		visibleBorder++;
		if (isGreen(pixel)) greenBorder++;
	};

	for (let x = 0; x < width; x++) {
		countBorderPixel(x);
		if (height > 1) countBorderPixel((height - 1) * width + x);
	}
	for (let y = 1; y < height - 1; y++) {
		countBorderPixel(y * width);
		if (width > 1) countBorderPixel(y * width + width - 1);
	}
	if (visibleBorder === 0 || greenBorder / visibleBorder < 0.6) return null;

	for (let pixel = 0; pixel < pixelCount; pixel++) {
		const offset = pixel * 4;
		const red = rgba[offset] ?? 0;
		const green = rgba[offset + 1] ?? 0;
		const blue = rgba[offset + 2] ?? 0;
		const dominance = green - Math.max(red, blue);
		const alpha = clamp(1 - (dominance - 40) / 90, 0, 1);
		rgba[offset + 3] = Math.round((rgba[offset + 3] ?? 255) * alpha);
		if (dominance > 0) rgba[offset + 1] = Math.min(green, Math.max(red, blue));
	}

	return sharp(rgba, {
		raw: { width, height, channels: 4 },
	})
		.png()
		.toBuffer();
}
