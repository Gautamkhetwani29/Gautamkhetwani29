import "./index.css";
import { Composition } from "remotion";
import { PiuSnooze, piuSnoozeDuration } from "./piu-snooze/PiuSnooze";
import { NurseryBrand, nurseryDuration } from "./nursery/NurseryBrand";
import { Basslila, basslilaDuration } from "./basslila/Basslila";
import { HeroLoop, HeroLoopPhone, heroLoopDuration } from "./hero/HeroLoop";
import { Basslila2, Basslila2Phone, basslila2Duration } from "./basslila2/Basslila2";
import { NurseryBrand2, NurseryBrand2Phone, nursery2Duration } from "./nursery2/NurseryBrand2";
import { PiuSnooze2, PiuSnooze2Phone, piuSnooze2Duration } from "./piu2/PiuSnooze2";
import { HeroLoop2, HeroLoop2Phone, heroLoop2Duration } from "./hero2/HeroLoop2";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="PiuSnooze"
        component={PiuSnooze}
        durationInFrames={piuSnoozeDuration}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="NurseryBrand"
        component={NurseryBrand}
        durationInFrames={nurseryDuration}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Basslila"
        component={Basslila}
        durationInFrames={basslilaDuration}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* The hero loop. Plays muted on repeat behind the headline, so it
          is built to meet its own first frame -- see HeroLoop. */}
      <Composition
        id="HeroLoop"
        component={HeroLoop}
        durationInFrames={heroLoopDuration}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* Same frame, same beats, same frame counts. The phone band is
          about 390px wide, a fifth of this frame, so the type is set
          larger — see hero/sizes.ts. Rendered at half scale. */}
      <Composition
        id="HeroLoopPhone"
        component={HeroLoopPhone}
        durationInFrames={heroLoopDuration}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* The one-shape hero loop: a single canvas, draw(t), 120 BPM. */}
      <Composition
        id="HeroLoop2"
        component={HeroLoop2}
        durationInFrames={heroLoop2Duration}
        fps={60}
        width={1920}
        height={1080}
      />
      {/* 1280 wide so 3x phones (a ~390px band is ~1170 device px) don't
          upscale it; draw() scales everything from the 1920 basis. */}
      <Composition
        id="HeroLoop2Phone"
        component={HeroLoop2Phone}
        durationInFrames={heroLoop2Duration}
        fps={60}
        width={1280}
        height={720}
      />
      {/* Piu Snooze case study, one-shape version. */}
      <Composition id="PiuSnooze2" component={PiuSnooze2} durationInFrames={piuSnooze2Duration} fps={60} width={1920} height={1080} />
      <Composition id="PiuSnooze2Phone" component={PiuSnooze2Phone} durationInFrames={piuSnooze2Duration} fps={60} width={1280} height={720} />
      <Composition id="NurseryBrand2" component={NurseryBrand2} durationInFrames={nursery2Duration} fps={60} width={1920} height={1080} />
      <Composition id="NurseryBrand2Phone" component={NurseryBrand2Phone} durationInFrames={nursery2Duration} fps={60} width={1280} height={720} />
      <Composition id="Basslila2" component={Basslila2} durationInFrames={basslila2Duration} fps={60} width={1920} height={1080} />
      <Composition id="Basslila2Phone" component={Basslila2Phone} durationInFrames={basslila2Duration} fps={60} width={1280} height={720} />
    </>
  );
};
