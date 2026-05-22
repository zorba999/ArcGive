declare module "@metamask/jazzicon" {
  /** Returns an SVG-bearing HTML element of given diameter, seeded by the given number. */
  export default function jazzicon(diameter: number, seed: number): HTMLElement;
}
