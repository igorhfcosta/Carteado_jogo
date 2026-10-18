import { CanvasTexture, SRGBColorSpace } from "three";
import { ATLAS_COLUMNS, ATLAS_ROWS } from "./diceGeometry.ts";
import type { DieDefinition } from "./diceGeometry.ts";

const TILE = 128;
const PIPS: Record<number, number[][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

export function createDieTexture(definition: DieDefinition, highlightedValue?: number) {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * ATLAS_COLUMNS;
  canvas.height = TILE * ATLAS_ROWS;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível criar a textura dos dados.");

  definition.faces.forEach((face, index) => {
    const originX = index % ATLAS_COLUMNS * TILE;
    const originY = Math.floor(index / ATLAS_COLUMNS) * TILE;
    context.save();
    context.translate(originX, originY);
    const gradient = context.createLinearGradient(0, 0, TILE, TILE);
    gradient.addColorStop(0, "#a445d7");
    gradient.addColorStop(0.55, "#7d26b5");
    gradient.addColorStop(1, "#511283");
    context.fillStyle = gradient;
    context.fillRect(0, 0, TILE, TILE);
    context.strokeStyle = "rgba(233,189,255,.30)";
    context.lineWidth = 2;
    context.beginPath();
    face.uv.forEach((point, corner) => {
      const x = point.x * TILE;
      const y = (1 - point.y) * TILE;
      if (corner === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.stroke();
    context.fillStyle = "#fff3ff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    if (definition.sides === 4) {
      // Every vertex repeats the same number on its three adjoining faces.
      face.uv.forEach((point, corner) => {
        const x = (0.5 + (point.x - 0.5) * 0.56) * TILE;
        const y = (0.5 - (point.y - 0.5) * 0.56) * TILE;
        context.save();
        context.translate(x, y);
        context.rotate(Math.atan2(y - TILE / 2, x - TILE / 2) + Math.PI / 2);
        const selected = face.indices[corner] + 1 === highlightedValue;
        context.globalAlpha = highlightedValue === undefined || selected ? 1 : 0.35;
        context.font = `bold ${selected ? 35 : 27}px Arial, sans-serif`;
        context.fillText(String(face.indices[corner] + 1), 0, 0);
        context.restore();
      });
    } else if (definition.sides === 6) {
      PIPS[face.value].forEach(([x, y]) => {
        context.beginPath();
        context.arc(TILE / 2 + x * 25, TILE / 2 + y * 25, 8, 0, Math.PI * 2);
        context.fill();
      });
    } else {
      // Presentation only: keep the validated face bright and soften neighboring labels.
      // Apply the same contrast to the 6/9 underline, without changing any atlas mapping.
      context.globalAlpha = highlightedValue === undefined || face.value === highlightedValue ? 1 : 0.22;
      context.font = `bold ${definition.sides === 10 ? 43 : 47}px Arial, sans-serif`;
      context.fillText(String(face.value), TILE / 2, TILE / 2 + 2);
      if (face.value === 6 || face.value === 9) {
        context.fillRect(TILE / 2 - 11, TILE / 2 + 27, 22, 2);
      }
    }
    context.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
