// The app's corner radii (lib/shape-context.tsx), in its default "rounded" shape.
export const shape = {
  item: "rounded-lg",
  bg: "rounded-lg",
  container: "rounded-xl",
  bgRadius: 8,
  containerRadius: 12,
} as const;

export function useShape() {
  return shape;
}

/** Radius for a surface inset inside another rounded one. */
export function nestedRadius(outerRadius: number, inset: number, borderWidth = 0) {
  return Math.max(0, outerRadius - inset - borderWidth);
}
