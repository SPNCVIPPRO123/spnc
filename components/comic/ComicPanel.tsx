import MoodBlob from "@/components/MoodBlob";
import ComicScene, { DARK_SCENES } from "@/components/comic/ComicScene";
import { charLook } from "@/components/comic/characters";
import type { PointerEvent as ReactPointerEvent, Ref } from "react";
import type { Actor, Bubble, CastMember, Panel, Phone } from "@/lib/comics";

function grayStyle(gray = 0) {
  return gray > 0 ? { filter: `grayscale(${gray}) brightness(${1 - gray * 0.12})` } : undefined;
}

export function ComicActor({ actor, size = 140, cast }: { actor: Actor; size?: number; cast?: CastMember[] }) {
  const c = charLook(actor.who, cast);
  // nhóm: 2 bạn đứng sau nhỏ hơn, 1 bạn đứng trước (cùng nét mặt)
  if (c.crowd) {
    return (
      <span className="comic-actor-art is-crowd" style={grayStyle(actor.gray)}>
        <span className="crowd-back is-left">
          <MoodBlob mood={actor.mood} size={size / 2} colors={c.crowd[0]} />
        </span>
        <span className="crowd-back is-right">
          <MoodBlob mood={actor.mood} size={size / 2} colors={c.crowd[1] ?? c.crowd[0]} />
        </span>
        <span className="crowd-front">
          <MoodBlob mood={actor.mood} size={(size * 3) / 5} colors={c.colors} accessory={c.accessory} />
        </span>
      </span>
    );
  }
  return (
    <span className="comic-actor-art" style={grayStyle(actor.gray)}>
      <MoodBlob mood={actor.mood} size={size} colors={c.colors} accessory={c.accessory} />
    </span>
  );
}

function PhoneMock({ phone, cast }: { phone: Phone; cast?: CastMember[] }) {
  const speakerName = (from: string) => charLook(from, cast).name;
  const [first, ...rest] = phone.messages;
  return (
    <div className="comic-phone">
      <div className="comic-phone-head">{phone.title}</div>
      <div className="comic-phone-body">
        {phone.app === "post" && first ? (
          <>
            <div className="comic-post">
              <div className="comic-post-photo" aria-hidden="true" />
              <p>{first.text}</p>
            </div>
            {rest.map((m, i) => (
              <p key={i} className="comic-comment">
                <b>{speakerName(m.from)}</b> {m.text}
              </p>
            ))}
          </>
        ) : (
          phone.messages.map((m, i) => {
            const mine = m.from === phone.owner;
            return (
              <div key={i} className={`comic-msg ${mine ? "is-mine" : ""}`}>
                {!mine && <span className="comic-msg-name">{speakerName(m.from)}</span>}
                <span className="comic-msg-text">{m.text}</span>
              </div>
            );
          })
        )}
        {phone.status && <p className="comic-phone-status">{phone.status}</p>}
      </div>
    </div>
  );
}

// cỡ mặc định nhân vật: rộng 27% khung (scale 1)
export const ACTOR_WIDTH = 27;

// nhân vật đứng trái/giữa/phải (cho đuôi bong bóng + bố cục cũ)
export function sideOf(a: Actor): "left" | "center" | "right" {
  if (a.x === undefined) return a.at;
  const center = a.x + (ACTOR_WIDTH * (a.scale ?? 1)) / 2;
  return center < 34 ? "left" : center > 66 ? "right" : "center";
}

// chế độ sửa (Xưởng truyện): bấm giữ để chọn, kéo nhân vật/bong bóng
export type PanelEdit = {
  selected?: { type: "actor" | "bubble"; index: number } | null;
  onGrab: (type: "actor" | "bubble", index: number, e: ReactPointerEvent) => void;
  artRef?: Ref<HTMLDivElement>;
};

export default function ComicPanel({ panel, edit, cast }: { panel: Panel; edit?: PanelEdit; cast?: CastMember[] }) {
  const speaker = (who: string) => panel.actors?.find((a) => a.who === who);
  const dark = DARK_SCENES.includes(panel.scene);
  const flowBubbles = (panel.bubbles ?? []).map((b, i) => ({ b, i })).filter(({ b }) => b.x === undefined);
  const freeBubbles = (panel.bubbles ?? []).map((b, i) => ({ b, i })).filter(({ b }) => b.x !== undefined);
  const isSel = (type: "actor" | "bubble", i: number) => edit?.selected?.type === type && edit.selected.index === i;
  const grab = (type: "actor" | "bubble", i: number) => (edit ? (e: ReactPointerEvent) => edit.onGrab(type, i, e) : undefined);

  // đuôi bong bóng chỉ về phía người đang nói
  function tailOf(b: Bubble): "left" | "center" | "right" {
    const a = speaker(b.who);
    if (!a) return "center";
    if (a.x === undefined || b.x === undefined) return sideOf(a);
    const center = a.x + (ACTOR_WIDTH * (a.scale ?? 1)) / 2;
    const w = b.w ?? 45;
    return center < b.x + w / 3 ? "left" : center > b.x + (2 * w) / 3 ? "right" : "center";
  }

  const bubbleText = (b: Bubble) => (
    <>
      <span className="sr-only">
        {charLook(b.who, cast).name} {b.kind === "think" ? "nghĩ" : "nói"}:{" "}
      </span>
      {b.text}
    </>
  );

  return (
    <figure className={`comic-panel ${dark ? "is-dark" : ""} ${panel.phone ? "has-phone" : ""} ${edit ? "comic-edit" : ""}`}>
      <div className="comic-art" ref={edit?.artRef}>
        <ComicScene scene={panel.scene} />
        {panel.caption && <span className="comic-caption">{panel.caption}</span>}

        {panel.phone && <PhoneMock phone={panel.phone} cast={cast} />}

        <div className="comic-actors">
          {panel.actors?.map((a, i) => (
            <span
              key={i}
              className={`comic-actor ${a.x === undefined ? `at-${a.at}` : "is-free"} ${isSel("actor", i) ? "is-selected" : ""}`}
              style={
                a.x === undefined
                  ? undefined
                  : { left: `${a.x}%`, top: `${a.y ?? 60}%`, bottom: "auto", width: `${ACTOR_WIDTH * (a.scale ?? 1)}%` }
              }
              onPointerDown={grab("actor", i)}
            >
              <ComicActor actor={a} cast={cast} />
            </span>
          ))}
        </div>

        {flowBubbles.length > 0 && (
          <div className="comic-bubbles">
            {flowBubbles.map(({ b, i }) => (
              <p
                key={i}
                className={`comic-bubble ${b.kind === "think" ? "is-think" : "is-say"} at-${tailOf(b)} ${isSel("bubble", i) ? "is-selected" : ""}`}
                onPointerDown={grab("bubble", i)}
              >
                {bubbleText(b)}
              </p>
            ))}
          </div>
        )}
        {freeBubbles.map(({ b, i }) => (
          <p
            key={i}
            className={`comic-bubble is-free ${b.kind === "think" ? "is-think" : "is-say"} at-${tailOf(b)} ${isSel("bubble", i) ? "is-selected" : ""}`}
            style={{ left: `${b.x}%`, top: `${b.y ?? 10}%`, width: `${b.w ?? 45}%` }}
            onPointerDown={grab("bubble", i)}
          >
            {bubbleText(b)}
          </p>
        ))}
      </div>
      {panel.note && <figcaption className="comic-note">{panel.note}</figcaption>}
    </figure>
  );
}
