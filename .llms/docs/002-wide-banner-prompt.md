# Wide banner prompts (spec 002-R14, 002-D9)

Prompts for the full-width desktop banner. Michael generates the images with an image AI, as he did for
today's `public/assets/banner.png` (light) and `banner-dark.png` (dark). Attach today's banner as a style
reference if the tool allows it.

## Size
- Target: **2880 × 600 px** (4.8 : 1). If the tool can't make that ratio, generate the widest it offers
  (21:9 or 3:1) at the highest resolution, and crop to 4.8 : 1 from the top or middle.
- The bottom ~100 px (one sixth) is covered by the cards: keep heads, horns and faces above it.
- Spread the figures evenly across the whole width; no single focal point in the middle, and no empty
  half. The left ~15% sits behind the avatar on wide screens, so keep it lighter there.

## Light banner prompt
> A very wide, horizontal hand-drawn doodle banner in a playful children's sketchbook style. Bold, slightly
> wobbly black ink outlines with soft pastel gradient fills (bubblegum pink, mint teal, butter yellow,
> lavender). A parade of whimsical animals spread evenly across the full width: unicorns with striped
> golden horns and pastel gradient bodies, a long-necked dinosaur in solid black, a teal giraffe, a
> cream unicorn drawn with only a few loose lines, and a small grey planet with a ring. Scattered small
> black dots and dashes as confetti between them. Plain warm off-white background (#faf9f6), no
> texture, no text, no border, no ground line. Keep every head and horn in the upper five sixths of the
> image; the bottom sixth is only legs, tails and background. Flat, clean, crisp lines, no shading
> beyond the soft gradients. Ultra-wide panoramic composition, 2880 by 600 pixels.

## Dark banner prompt
> The same very wide hand-drawn doodle banner at night. The same parade of whimsical animals (unicorns
> with golden horns, a long-necked dinosaur, a giraffe, a loosely drawn unicorn, a small ringed planet),
> drawn as glowing neon pastel line art: soft pink, mint, gold and lavender outlines with a gentle glow,
> pastel gradient fills at low brightness. Deep midnight navy-black background (#090a0f), with tiny
> twinkling stars, sparkles and a few small glowing dots scattered between the animals. No text, no
> border, no ground line. Keep every head and horn in the upper five sixths of the image; the bottom
> sixth is only legs, tails and background. Ultra-wide panoramic composition, 2880 by 600 pixels.

## After generating
- Check both images match each other's layout roughly (same animals in similar places), so the
  light/dark cross-fade looks like the same scene changing.
- Hand them to the agent (Google Drive works: the agent can download from Drive). The agent converts
  them to WebP under 400 KB each and saves them as `public/assets/banner-wide.webp` and
  `public/assets/banner-wide-dark.webp`.
