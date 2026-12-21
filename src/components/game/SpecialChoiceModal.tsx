import "../../styles/AugmentChoiceModal.css";
import { useMemo, type CSSProperties } from "react";
import { useChoiceIntro } from "../../hooks/useChoiceIntro";
import { PieceShape } from "../piece";
import { SPECIAL_LABELS, SPECIAL_SUMMARIES } from "../../mocks/specials";
import { createPieceInstance, pieceBounds } from "../../utils/pieceUtils";
import type { PieceTemplate, SpecialType } from "../../types";

interface SpecialChoiceModalProps {
  choices: PieceTemplate[];
  onChoose: (template: PieceTemplate) => void;
}

function SpecialChoiceModal({ choices, onChoose }: SpecialChoiceModalProps) {
  const { introStyle, cardProps } = useChoiceIntro(onChoose);
  const previews = useMemo(
    () =>
      choices.map((template) => ({
        template,
        preview: createPieceInstance(template),
        bounds: pieceBounds(template),
      })),
    [choices],
  );
  // Size all three choices against the longest piece so one cell always has the same scale.
  const choiceSpan = Math.max(
    3,
    ...previews.map(({ bounds }) => Math.max(bounds.rows, bounds.cols)),
  );

  return (
    <div
      className="augment-choice-backdrop"
      style={introStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="special-choice-title"
    >
      <section className="augment-choice-panel">
        <div className="augment-choice-heading">
          <strong id="special-choice-title">블록 해금</strong>
        </div>
        <div
          className="augment-choice-list"
          style={{ "--choice-span": choiceSpan } as CSSProperties}
        >
          {previews.map(({ template, preview, bounds }) => {
            const special = template.special as SpecialType | undefined;
            const label = special ? SPECIAL_LABELS[special] : "기본 블록";
            return (
              <button
                aria-label={`${label}, ${bounds.cols}열 ${bounds.rows}행 ${preview.cells.length}칸 해금`}
                className="augment-choice-card special-choice-card new"
                key={preview.uid}
                {...cardProps(template)}
                type="button"
              >
                <span className="augment-choice-new">신규</span>
                <span className="augment-choice-icon special-choice-shape">
                  <PieceShape piece={preview} />
                </span>
                <span className="augment-choice-title">{label}</span>
                <span className="augment-choice-summary">
                  {special
                    ? SPECIAL_SUMMARIES[special]
                    : "이 블록을 덱에 해금합니다."}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default SpecialChoiceModal;
