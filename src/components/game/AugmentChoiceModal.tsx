import { useState } from "react";
import "../../styles/AugmentChoiceModal.css";
import {
  getAugmentEffectText,
  getAugmentLevel,
  getNextAugmentScore,
} from "../../features/augments";
import {
  AUGMENT_TYPE_LABEL,
} from "../../mocks/augmentData";
import { augmentChoices } from "../../features/normalEngine";
import { useChoiceIntro } from "../../hooks/useChoiceIntro";
import type { AugmentDetail, AugmentId, AugmentState } from "../../types";

interface AugmentChoiceModalProps {
  rngState: number;
  augmentState: AugmentState;
  onChoose: (id: AugmentId) => void;
  score: number;
}

export function AugmentChoiceModal({
  augmentState,
  rngState,
  onChoose,
  score,
}: AugmentChoiceModalProps) {
  // Roll the offered augments once per modal mount so they stay stable while open.
  const [choices] = useState<AugmentDetail[]>(() =>
    augmentChoices(augmentState, rngState),
  );
  const { introStyle, cardProps } = useChoiceIntro(onChoose);

  return (
    <div
      className="augment-choice-backdrop"
      style={introStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="augment-choice-title"
    >
      <section className="augment-choice-panel">
        <div className="augment-choice-heading">
          <strong id="augment-choice-title">증강 선택</strong>
        </div>
        <div className="augment-choice-list">
          {choices.map(({ Icon, id, label, summary, type }) => {
            const currentLevel = getAugmentLevel(augmentState, id);
            const nextLevel = currentLevel + 1;
            const isNewAugment = currentLevel === 0;

            return (
              <button
                aria-label={`${label} ${nextLevel}레벨 선택: ${getAugmentEffectText(id, nextLevel)}`}
                className={`augment-choice-card ${isNewAugment ? "new" : ""}`}
                key={id}
                {...cardProps(id)}
                type="button"
              >
                {isNewAugment && (
                  <span className="augment-choice-new">신규</span>
                )}
                <span className={`augment-choice-type type-${type}`}>
                  {AUGMENT_TYPE_LABEL[type]}
                </span>
                <span className="augment-choice-icon">
                  <Icon size="50%" aria-hidden="true" />
                </span>
                <span className="augment-choice-title">
                  {label} {nextLevel > 1 ? `${nextLevel}레벨` : ""}
                </span>
                <span className="augment-choice-summary">{summary}</span>
                <span className="augment-choice-effect">
                  {getAugmentEffectText(id, nextLevel)}
                </span>
              </button>
            );
          })}
        </div>
        <p className="augment-choice-progress">
          다음 증강까지 목표 점수:{" "}
          {getNextAugmentScore(
            score,
            getAugmentLevel(augmentState, "augment-discount"),
          )}
        </p>
      </section>
    </div>
  );
}

export default AugmentChoiceModal;
