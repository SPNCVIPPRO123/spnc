import MoodBlob from "@/components/MoodBlob";
import ComicScene, { DARK_SCENES } from "@/components/comic/ComicScene";
import { CHARACTERS, type CharacterKey } from "@/components/comic/characters";
import type { Actor, Panel, Phone } from "@/lib/comics";

function grayStyle(gray = 0) {
  return gray > 0 ? { filter: `grayscale(${gray}) brightness(${1 - gray * 0.12})` } : undefined;
}

function speakerName(from: string) {
  return from in CHARACTERS ? CHARACTERS[from as CharacterKey].name : from;
}

export function ComicActor({ actor, size = 140 }: { actor: Actor; size?: number }) {
  const c = CHARACTERS[actor.who];
  return (
    <span className="comic-actor-art" style={grayStyle(actor.gray)}>
      <MoodBlob mood={actor.mood} size={size} colors={c.colors} accessory={c.accessory} />
    </span>
  );
}

function PhoneMock({ phone }: { phone: Phone }) {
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

export default function ComicPanel({ panel }: { panel: Panel }) {
  const positionOf = (who: CharacterKey) => panel.actors?.find((a) => a.who === who)?.at ?? "center";
  const dark = DARK_SCENES.includes(panel.scene);

  return (
    <figure className={`comic-panel ${dark ? "is-dark" : ""} ${panel.phone ? "has-phone" : ""}`}>
      <div className="comic-art">
        <ComicScene scene={panel.scene} />
        {panel.caption && <span className="comic-caption">{panel.caption}</span>}

        {panel.phone && <PhoneMock phone={panel.phone} />}

        <div className="comic-actors">
          {panel.actors?.map((a) => (
            <span key={a.who} className={`comic-actor at-${a.at}`}>
              <ComicActor actor={a} />
            </span>
          ))}
        </div>

        {panel.bubbles && panel.bubbles.length > 0 && (
          <div className="comic-bubbles">
            {panel.bubbles.map((b, i) => (
              <p key={i} className={`comic-bubble ${b.kind === "think" ? "is-think" : "is-say"} at-${positionOf(b.who)}`}>
                <span className="sr-only">
                  {CHARACTERS[b.who].name} {b.kind === "think" ? "nghĩ" : "nói"}:{" "}
                </span>
                {b.text}
              </p>
            ))}
          </div>
        )}
      </div>
      {panel.note && <figcaption className="comic-note">{panel.note}</figcaption>}
    </figure>
  );
}
