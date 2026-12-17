import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import { draw, type Assets } from "./draw";
import { mulberry32 } from "./motion";
import { DESKTOP, LOOP_FRAMES, PHONE, type Profile } from "./timeline";

export const heroLoop2Duration = LOOP_FRAMES;

const geist = loadGeist("normal", { weights: ["400", "500"], subsets: ["latin", "latin-ext"] });
const geistMono = loadGeistMono("normal", { weights: ["400"], subsets: ["latin"] });

// Motion blur: each frame is the average of SUB subframes spread over half a
// frame (a 180-degree shutter). Averaged by running alpha blend.
const SUB = 6;
const SHUTTER = 0.5;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

// Static film grain: one seeded tile, the same every frame, so it hides
// gradient banding without costing the encoder anything.
const makeGrain = () => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const im = g.createImageData(256, 256);
  const rnd = mulberry32(42);
  for (let i = 0; i < im.data.length; i += 4) {
    const white = rnd() > 0.5;
    const v = white ? 255 : 0;
    im.data[i] = v;
    im.data[i + 1] = v;
    im.data[i + 2] = v;
    im.data[i + 3] = Math.floor(rnd() * (white ? 9 : 12));
  }
  g.putImageData(im, 0, 0);
  return c;
};

const Loop: React.FC<{ profile: Profile }> = ({ profile }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender("hero loop assets"));
  const [assets, setAssets] = useState<(Assets & { grain: HTMLCanvasElement }) | null>(null);
  const sub = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    Promise.all([
      geist.waitUntilDone(),
      geistMono.waitUntilDone(),
      Promise.all(
        Array.from({ length: 11 }, (_, i) =>
          loadImage(staticFile(`logos/logo-${String(i + 1).padStart(2, "0")}.png`)),
        ),
      ),
    ])
      .then(async ([, , logos]) => {
        await document.fonts.load(`500 40px ${geist.fontFamily}`, "₹3.3Cr+ Gautam");
        await document.fonts.load(`400 40px ${geist.fontFamily}`, "Search");
        await document.fonts.load(`400 40px ${geistMono.fontFamily}`, "META");
        setAssets({
          logos,
          sans: geist.fontFamily,
          mono: geistMono.fontFamily,
          grain: makeGrain(),
        });
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
      });
  }, [handle]);

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext("2d")!;
    if (!sub.current) {
      sub.current = document.createElement("canvas");
      sub.current.width = width;
      sub.current.height = height;
    }
    const sctx = sub.current.getContext("2d")!;
    const tf = frame / fps;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < SUB; i++) {
      const t = (frame + (i / SUB) * SHUTTER) / fps;
      sctx.save();
      draw({ ctx: sctx, W: width, H: height, t, tf, p: profile, assets });
      sctx.restore();
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(sub.current, 0, 0);
    }
    ctx.globalAlpha = 1;
    const pat = ctx.createPattern(assets.grain, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, width, height);
    }
  }, [frame, fps, width, height, assets, profile]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060908" }}>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};

export const HeroLoop2: React.FC = () => <Loop profile={DESKTOP} />;
export const HeroLoop2Phone: React.FC = () => <Loop profile={PHONE} />;
