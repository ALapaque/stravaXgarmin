/* Teinte d'un couloir : le type de séance, ou le gris clair d'une marche. Toujours une variable des thèmes. */
import type { LaneType } from '#shared/utils/lanes'

export const laneColor = (t: LaneType) => `var(--type-${t})`
