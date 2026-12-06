import { readFileSync } from 'fs';

import satori from 'satori';
import sharp from 'sharp';

import { categoryIconSrc } from '@/components/categoryTile';
import { categoryStyle } from '@/lib/category-style';
import { displayWidth } from '@/lib/heading-rules';

// OG image in the paper design: ink on white, the title large, the category
// icon (src/lib/category-style.ts) as the only colour. Rendered at build time; no network access (the emoji
// fetch from a CDN is gone).

const fontData = readFileSync('./src/assets/LineSeedJP-Bold.ttf');
const logoBuffer = readFileSync('./src/assets/logo_512.png');
const logoSrc = `data:image/png;base64,${logoBuffer.toString('base64')}`;

// theme.css light palette
const BG = '#ffffff';
const FG = '#1a1a1a';
const MUTED = '#5c5c5c';

const WIDTH = 1200;
const HEIGHT = 630;
const PADDING = 72;

/**
 * The largest title size that fits in three lines. A title within the 32-unit
 * rule (heading-rules.ts) fits two lines at 64px; longer legacy titles step
 * down. Units: full-width = 1, half-width = 0.55 (displayWidth).
 */
export const titleFontSize = (title: string): number => {
  const units = displayWidth(title);
  const perLine = (size: number) => (WIDTH - PADDING * 2) / size;
  if (units <= perLine(64) * 2) return 64;
  if (units <= perLine(56) * 2) return 56;
  if (units <= perLine(48) * 3) return 48;
  return 40;
};

const ogImage = async (title: string, date?: Date, category?: string) => {
  const meta = [category, date?.toISOString().slice(0, 10)]
    .filter(Boolean)
    .join(' · ');

  const svg = await satori(
    <div
      style={{
        fontFamily: 'LINE Seed JP, sans-serif',
        background: BG,
        color: FG,
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: `${PADDING}px`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <img
            src={logoSrc}
            alt=""
            width={44}
            height={44}
            style={{ borderRadius: '9999px' }}
          />
          <span style={{ fontSize: '30px', fontWeight: 700 }}>funailog</span>
        </div>
        {category && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '88px',
              height: '88px',
              borderRadius: '20px',
              background: categoryStyle(category).tint,
            }}
          >
            <img
              src={categoryIconSrc(category)}
              alt=""
              width={52}
              height={52}
            />
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          flexGrow: 1,
          alignItems: 'center',
        }}
      >
        <h1
          style={{
            fontSize: `${titleFontSize(title)}px`,
            fontWeight: 700,
            lineHeight: 1.4,
            letterSpacing: '-0.01em',
            wordBreak: 'keep-all',
            overflowWrap: 'break-word',
            margin: 0,
          }}
        >
          {title}
        </h1>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          paddingTop: '24px',
          borderTop: `2px solid ${FG}`,
          fontSize: '24px',
          color: MUTED,
        }}
      >
        <span>{meta}</span>
        <span>funailog.com</span>
      </div>
    </div>,
    {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: 'LINE Seed JP', data: fontData, weight: 700, style: 'normal' },
      ],
    },
  );

  return await sharp(Buffer.from(svg)).png().toBuffer();
};

export default ogImage;

/** List thumbnail for a post without a photo: the category icon on its tint. */
export const categoryThumbnail = async (
  category: string | undefined,
  width: number,
  height: number,
): Promise<Buffer> => {
  const icon = Math.round(height * 0.46);
  const svg = await satori(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        background: categoryStyle(category).tint,
      }}
    >
      <img src={categoryIconSrc(category)} alt="" width={icon} height={icon} />
    </div>,
    { width, height, fonts: [] },
  );
  return await sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
};
