import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import { mulberry32 } from "../hero2/motion";
import { DESKTOP, LOOP_SECONDS, PHONE, draw, type Assets, type Profile } from "./draw";

export const piuSnooze2Duration = Math.round(LOOP_SECONDS * 60);

const geist = loadGeist("normal", { weights: ["400", "500"], subsets: ["latin", "latin-ext"] });
const geistMono = loadGeistMono("normal", { weights: ["400"], subsets: ["latin"] });

const SUB = 6;
const SHUTTER = 0.5;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

const makeGrain = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const im = g.createImageData(256, 256);
  const rnd = mulberry32(42);
  for (let i = 0; i < im.data.length; i += 4) {
    const w = rnd() > 0.5;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = w ? 255 : 0;
    im.data[i + 3] = Math.floor(rnd() * (w ? 9 : 12));
  }
  g.putImageData(im, 0, 0);
  return c;
};

const Film: React.FC<{ profile: Profile }> = ({ profile }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const sub = useRef<HTMLCanvasElement | null>(null);
  const [handle] = useState(() => delayRender("piu assets"));
  const [assets, setAssets] = useState<(Assets & { grain: HTMLCanvasElement }) | null>(null);

  useEffect(() => {
    Promise.all([
      geist.waitUntilDone(),
      geistMono.waitUntilDone(),
      loadImage(staticFile("piu-logo.png")),
      loadImage(staticFile("piu-catalogue-ads.png")),
    ])
      .then(async ([, , logo, ads]) => {
        await document.fonts.load(`500 40px ${geist.fontFamily}`, "₹1,04,106 Piu");
        await document.fonts.load(`400 40px ${geist.fontFamily}`, "Not");
        await document.fonts.load(`400 40px ${geistMono.fontFamily}`, "THE");
        setAssets({ logo, ads, sans: geist.fontFamily, mono: geistMono.fontFamily, grain: makeGrain() });
        continueRender(handle);
      })
      .catch((e) => console.error(e));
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
    for (let i = 0; i < SUB; i++) {
      const t = (frame + (i / SUB) * SHUTTER) / fps;
      sctx.save();
      draw(sctx, width, height, t, tf, profile, assets);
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

export const PiuSnooze2: React.FC = () => <Film profile={DESKTOP} />;
export const PiuSnooze2Phone: React.FC = () => <Film profile={PHONE} />;
