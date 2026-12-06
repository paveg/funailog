import { readFileSync } from 'fs';

import satori from 'satori';
import sharp from 'sharp';

import { emojiSrc } from '@/components/emojiSrc';
import { categoryLabel } from '@/lib/categories';
import { categoryStyle } from '@/lib/category-style';
import { displayWidth } from '@/lib/heading-rules';
import { readTokens } from '@/lib/theme-contrast';

const fontData = readFileSync('./src/assets/LineSeedJP-Bold.ttf');
const logoBuffer = readFileSync('./src/assets/logo_512.png');
const logoSrc = `data:image/png;base64,${logoBuffer.toString('base64')}`;

const light = readTokens(
  readFileSync('./src/styles/theme.css', 'utf-8'),
  ':root',
);
const BG = light['background'];
const FG = light['foreground'];
const MUTED = light['muted-foreground'];

const WIDTH = 1200;
const HEIGHT = 630;
const PADDING = 72;

export const titleFontSize = (title: string): number => {
  const units = displayWidth(title);
  const perLine = (size: number) => (WIDTH - PADDING * 2) / size;
  if (units <= perLine(64) * 2) return 64;
  if (units <= perLine(56) * 2) return 56;
  if (units <= perLine(48) * 3) return 48;
  return 40;
};

const ogImage = async (
  title: string,
  date?: Date,
  category?: string,
  emoji?: string,
) => {
  const meta = [
    category && categoryLabel(category),
    date?.toISOString().slice(0, 10),
  ]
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
          flexDirection: 'column',
          flexGrow: 1,
          justifyContent: 'center',
          gap: '32px',
        }}
      >
        {emoji && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '120px',
              height: '120px',
              borderRadius: '28px',
              background: categoryStyle(category).tint,
            }}
          >
            <img src={emojiSrc(emoji)} alt="" width={76} height={76} />
          </div>
        )}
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
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '24px',
          borderTop: `2px solid ${FG}`,
          fontSize: '24px',
          color: MUTED,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src={logoSrc}
            alt=""
            width={36}
            height={36}
            style={{ borderRadius: '9999px' }}
          />
          <span style={{ color: FG, fontWeight: 700 }}>funailog</span>
        </div>
        <span>{meta}</span>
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

export const emojiThumbnail = async (
  emoji: string,
  category: string | undefined,
  width: number,
  height: number,
): Promise<Buffer> => {
  const icon = Math.round(height * 0.5);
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
      <img src={emojiSrc(emoji)} alt="" width={icon} height={icon} />
    </div>,
    { width, height, fonts: [] },
  );
  return await sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
};
