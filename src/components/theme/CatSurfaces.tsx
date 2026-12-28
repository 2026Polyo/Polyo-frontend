import { memo, useId, useLayoutEffect, useRef, useState } from "react";
import { CAT_STROKE, catOutline } from "../../features/themes/catOutline";
import { CAT_COATS, getSpecialAppearance } from "../../features/themes/specialAppearance";
import type { CatRegion } from "../../features/themes/catRegions";

interface Surface {
  region: CatRegion;
  color?: string | null;
  preview?: boolean;
}

export default memo(function CatSurfaces({
  surfaces,
  rows,
  cols,
}: {
  surfaces: Surface[];
  rows: number;
  cols: number;
}) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [grid, setGrid] = useState({ stepX: 28, stepY: 28, gap: 2, patternSize: 48 });

  useLayoutEffect(() => {
    const layer = svg.current!.parentElement!;
    // Read layout pixels before transforms so drag scaling and browser zoom
    // apply to the fill, straight edges and arcs together.
    function measure() {
      const style = getComputedStyle(layer);
      const gap = parseFloat(style.columnGap);
      const stepX = (parseFloat(style.width) + gap) / cols;
      const stepY = (parseFloat(style.height) + gap) / rows;
      if (!(stepX > gap && stepY > gap)) return;
      const patternSize = layer.closest(".mini-grid") ? 48 : 72;
      setGrid((prev) =>
        prev.stepX === stepX && prev.stepY === stepY && prev.gap === gap && prev.patternSize === patternSize
          ? prev
          : { stepX, stepY, gap, patternSize },
      );
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(layer);
    return () => observer.disconnect();
  }, [rows, cols]);

  const { stepX, stepY, gap, patternSize } = grid;
  return (
    <svg ref={svg} className="cat-surfaces" fillRule="evenodd" strokeWidth={CAT_STROKE}>
      {surfaces.map(({ region, color, preview }) => {
        const special = getSpecialAppearance(color);
        const coat = special && CAT_COATS[special];
        const key = (preview ? "preview-" : "") + region.id;
        const patternId = `${id}-coat-${key}`;
        return (
          <g key={key} opacity={preview ? 0.55 : 1}>
            {coat && (
              <pattern id={patternId} patternUnits="userSpaceOnUse" width={patternSize} height={patternSize}>
                <rect width={patternSize} height={patternSize} fill={coat.color} />
                <image href={coat.pattern} width={patternSize} height={patternSize} />
              </pattern>
            )}
            <path
              d={catOutline(region.cells, stepX, stepY, gap)}
              fill={coat ? `url(#${patternId})` : "#fff"}
              stroke={coat ? coat.edge : "#ad98c3"}
            />
          </g>
        );
      })}
    </svg>
  );
});
