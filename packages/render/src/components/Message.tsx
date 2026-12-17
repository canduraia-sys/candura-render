import { useId } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { MessageApi } from "./api";

/** As alturas da onda ilustrativa (de 24): um desenho fixo, e não o som de ninguém. */
const WAVE = [7, 14, 21, 12, 18, 9, 23, 15, 8, 19, 13, 6, 17, 11, 20, 7, 14, 9, 18, 5, 13, 8];

/** Uma mensagem de conversa ilustrada: quem fala, por escrito, e o balão. A de voz é um desenho com a duração, sem tocador. */
export const Message = createComponentImplementation(MessageApi, ({ props, buildChild }) => {
  const label = useId();
  return (
    <div className="cd-message" data-side={props.side === "sent" ? "sent" : "received"} role="group" aria-labelledby={label}>
      <p id={label} className="cd-message-label">
        {props.label}
      </p>
      <div className="cd-message-bubble">
        {props.voice ? (
          <p className="cd-message-voice">
            <span className="cd-visually-hidden">Mensagem de voz, </span>
            <svg viewBox="0 0 110 24" aria-hidden="true">
              {WAVE.map((height, index) => (
                <rect key={index} x={index * 5} y={(24 - height) / 2} width="3" height={height} rx="1.5" />
              ))}
            </svg>
            <span>{props.voice}</span>
          </p>
        ) : null}
        {props.child ? buildChild(props.child) : null}
      </div>
    </div>
  );
});
