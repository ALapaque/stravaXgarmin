/*
 * Apparence : Auto (celle du téléphone), Sombre ou Clair. Gardée dans un cookie, pour être appliquée dès le
 * rendu serveur (pas de flash au chargement). Couleurs : app/assets/css/themes.css.
 */
export const THEMES = [
  { id: 'auto', label: 'Auto', description: 'Comme ton téléphone' },
  { id: 'sombre', label: 'Sombre', description: 'Fond noir' },
  { id: 'clair', label: 'Clair', description: 'Fond blanc' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

/** Fond de chaque thème, pour la barre d'état du téléphone (mêmes valeurs que --bg) */
export const THEME_BG = { sombre: '#0c0e11', clair: '#ffffff' } as const

/** Thèmes des versions d'avant la 2.0 : le seul clair reste clair, les autres étaient sombres */
const OLD: Record<string, ThemeId> = { papier: 'clair', neon: 'sombre', carbone: 'sombre', abysse: 'sombre', retro: 'sombre', trail: 'sombre' }

export function useTheme() {
  const cookie = useCookie<string>('stravaxgarmin-theme', {
    default: () => 'auto',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  const theme = computed<ThemeId>({
    get: () => THEMES.find((t) => t.id === cookie.value)?.id ?? OLD[cookie.value] ?? 'auto',
    set: (value) => {
      cookie.value = value
    },
  })
  const current = computed(() => THEMES.find((t) => t.id === theme.value)!)
  return { theme, current, themes: THEMES }
}
