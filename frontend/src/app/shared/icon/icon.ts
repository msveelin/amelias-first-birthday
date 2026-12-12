import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Every drawing the site uses, named by what it draws.
 *
 * The first seven belong to the arcade's games, the last three to the
 * homepage's keepsake chapters — but the component does not know or care
 * which, so a screen that wants a camera asks for a camera.
 */
export type IconName =
  | 'baby'
  | 'masks'
  | 'note'
  | 'grid'
  | 'footprints'
  | 'camera'
  | 'bulb'
  | 'tent'
  | 'photos'
  | 'letter';

/**
 * One drawing, as inline SVG.
 *
 * The artwork is Lucide (ISC — the licence sits beside this file), pasted in
 * rather than installed: ten icons do not need a package, and nothing is
 * fetched at runtime, which matters on a phone at a party.
 *
 * Colour comes from the caller — every line is `currentColor`, so a tile or
 * a card tints its icon by setting `color`.
 *
 * An icon here always sits beside words that already say the same thing, so
 * every drawing is `aria-hidden`.
 */
@Component({
  selector: 'olb-icon',
  templateUrl: './icon.html',
  styles: `
    :host {
      display: block;
      line-height: 0;
    }

    svg {
      width: 100%;
      height: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<IconName>();
}
