import { getImage } from 'astro:assets';
import driving from '../assets/images/antonio-driving.jpeg';
import hero from '../assets/images/antonio-hero.jpeg';
import heroAlt from '../assets/images/antonio-hero-alt.jpeg';
import portrait from '../assets/images/antonio-portrait.jpeg';
import portraitWide from '../assets/images/antonio-portrait-2.jpeg';
import logo from '../assets/images/logo.png';
import emblem from '../assets/images/logo-marino-emblem.png';
import partner from '../assets/images/drivelab-partner.jpg';

// The public originals remain available for existing inbound image links.
const images = {
  '/antonio-driving.jpeg': driving,
  '/antonio-hero.jpeg': hero,
  '/antonio-hero-alt.jpeg': heroAlt,
  '/antonio-portrait.jpeg': portrait,
  '/antonio-portrait-2.jpeg': portraitWide,
  '/logo.png': logo,
  '/logo-marino-emblem.png': emblem,
  '/drivelab-partner.jpg': partner,
};

export async function responsiveImage(path: string, sizes: string, widths = [480, 800, 1200, 1600]) {
  const source = images[path as keyof typeof images];
  if (!source) throw new Error(`Register the image before using responsiveImage: ${path}`);
  const candidates = [...new Set(widths.map(width => Math.min(width, source.width)))];
  const quality = path.endsWith('.jpeg') ? 72 : 82;
  const variants = await Promise.all(candidates.map(width => getImage({ src: source, width, format: 'webp', quality })));
  const fallback = variants[Math.min(1, variants.length - 1)];
  return {
    src: fallback.src,
    srcset: variants.map((variant, index) => `${variant.src} ${candidates[index]}w`).join(', '),
    sizes,
    width: source.width,
    height: source.height,
  };
}
