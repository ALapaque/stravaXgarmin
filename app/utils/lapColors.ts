/*
 * Teintes des étapes d'une séance, partagées par les graphiques et l'image à partager : toujours des variables
 * des thèmes. L'effort a la teinte du type de séance (« --effort », posé par l'écran ; le fractionné sinon) ; tout ce qui est calme est gris (les teintes vives disent un
 * type de séance, jamais une étape facile).
 */
import type { LegendKey } from '#shared/utils/runchart'

/** Séance reliée : une teinte par nature d'étape */
export const LAP_KIND_COLORS: Record<string, string> = {
  warmup: 'var(--calm-3)',
  cooldown: 'var(--calm-3)',
  interval: 'var(--effort, var(--type-interval))',
  recovery: 'var(--calm-2)',
  rest: 'var(--calm-1)',
  other: 'var(--calm-4)',
  repeat: 'var(--ink)',
}

/** Étape sans nature connue (« Hors séance ») */
export const LAP_NO_KIND_COLOR = 'var(--calm-1)'

/** Sans séance reliée : une seule teinte (celle du type de course), de plus en plus franche avec la vitesse */
export const LAP_TIER_MIX = [38, 58, 78, 100]

/** Pastilles de la légende (« missed » n'a pas de teinte : un fantôme hachuré) */
export const LAP_LEGEND_COLORS: Record<Exclude<LegendKey, 'missed'>, string> = {
  calm: LAP_KIND_COLORS.warmup!,
  interval: LAP_KIND_COLORS.interval!,
  recovery: LAP_KIND_COLORS.recovery!,
  other: LAP_KIND_COLORS.other!,
  none: LAP_NO_KIND_COLOR,
  partial: 'var(--effort, var(--type-interval))',
}
