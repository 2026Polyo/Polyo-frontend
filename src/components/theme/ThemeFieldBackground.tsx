import type { CSSProperties } from "react";
import type { GameTheme } from "../../features/themes";

export default function ThemeFieldBackground({
  background,
}: {
  background: NonNullable<GameTheme["background"]>;
}) {
  return (
    <picture
      className="theme-field-background"
      aria-hidden="true"
      style={
        {
          "--field-image-height": `${background.height}%`,
          "--field-image-focus-x": `${background.focalPoint.x}%`,
          "--field-image-focus-y": `${background.focalPoint.y}%`,
          "--field-image-position-x": `${background.position.x}%`,
          "--field-image-position-y": `${background.position.y}%`,
        } as CSSProperties
      }
    >
      {background.mobileSrc && (
        <source media="(max-width: 720px)" srcSet={background.mobileSrc} />
      )}
      <img
        className="theme-field-image"
        src={background.src}
        alt=""
        decoding="async"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
    </picture>
  );
}
