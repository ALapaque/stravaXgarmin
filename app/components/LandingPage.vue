<script setup lang="ts">
/*
 * Présentation de l'appli et connexion, affichée sur / et /connexion quand rien n'est connecté : ce qu'elle fait
 * en une phrase, les boutons, une semaine d'exemple en couloirs, trois raisons, la confidentialité.
 */
import type { WeekLane } from '#shared/utils/lanes'

useHead({
  title: 'stravaXgarmin · Tes courses Garmin, bien nommées sur Strava',
  meta: [{ name: 'description', content: 'Fini les « Morning Run » : le nom de ta séance sur Strava, un Débrief après chaque course, sur tapis comme dehors, et ton plan face à ce que tu as couru.' }],
})

const route = useRoute()
const { accounts } = useAccounts()
const { enter: enterDemo } = useDemo()

const ERRORS: Record<string, string> = {
  'strava-refus': 'Connexion Strava annulée.',
  'strava-etat': 'La connexion Strava a expiré, recommence.',
  'strava-permissions': 'Coche « modifier tes activités » sur Strava : sans ça, impossible de renommer.',
}
const error = computed(() => ERRORS[String(route.query.erreur ?? '')])

/** Une semaine d'exemple (inventée) */
const lane = (id: string, day: string, type: WeekLane['type'], km: number, amount: string, state: WeekLane['state']): WeekLane => ({ id, kind: 'run', date: '', day, title: '', type, km, amount, state })
const WEEK = [
  lane('1', 'LUN', 'recovery', 5, '5', 'done'),
  lane('2', 'MAR', 'interval', 8.4, '8,4', 'done'),
  lane('3', 'JEU', 'easy', 7, '7', 'today'),
  lane('4', 'SAM', 'long', 14, '14', 'planned'),
]

const REASONS = [
  { title: 'Le vrai nom de ta séance', text: 'Ta montre sait que c’était un fractionné. Son nom arrive sur Strava à la place de « Morning Run ».' },
  { title: 'Un débrief en trente secondes', text: 'Séance faite, écourtée ou ratée, ton ressenti sur 10, quelques mots : publiés sous ta description, sans toucher à ton texte.' },
  { title: 'Ton plan face à tes courses', text: 'Chaque course est comparée à la séance prévue, même sur tapis, et tu vois si tu tiens le cap.' },
]
</script>

<template>
  <div class="stack stack--wide landing">
    <header class="top">
      <span class="logo"><img src="/favicon.svg" alt="" width="34" height="34">stravaXgarmin</span>
      <button v-if="!accounts.strava.connected" type="button" class="link" @click="enterDemo">Démo</button>
      <NuxtLink v-else to="/" class="link">Accueil</NuxtLink>
    </header>

    <section class="hero">
      <div class="pitch">
        <h1 class="h1 title">Tes courses Garmin, bien nommées sur Strava.</h1>
        <p class="lead">Et ton plan face à ce que tu as vraiment couru, dehors comme sur tapis.</p>
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <div class="actions">
          <a v-if="!accounts.strava.connected" href="/api/auth/strava/login" class="btn btn--brand cta"><BrandMark brand="strava" :size="28" />Connecter Strava</a>
          <NuxtLink v-else to="/" class="btn btn--primary">Aller à l’accueil</NuxtLink>
          <NuxtLink v-if="!accounts.garmin.connected" to="/connexion/garmin" class="btn btn--secondary"><BrandMark brand="garmin" :size="28" />Connecter Garmin</NuxtLink>
          <button v-if="!accounts.strava.connected" type="button" class="link center" @click="enterDemo">Essayer avec des données fictives</button>
        </div>
      </div>
      <WeekTrack class="week" :lanes="WEEK" value="7" unit="km" />
    </section>

    <section class="reasons" aria-label="Ce que fait l’appli">
      <article v-for="r in REASONS" :key="r.title">
        <h2 class="h2">{{ r.title }}</h2>
        <p>{{ r.text }}</p>
      </article>
    </section>

    <section class="privacy">
      <h2 class="h2">Aucune donnée stockée chez nous</h2>
      <ul>
        <li>Ni tes courses ni tes comptes ne sont conservés sur nos serveurs.</li>
        <li>Tes accès Strava et Garmin restent chiffrés dans ton navigateur. Te déconnecter les efface.</li>
        <li>Ton mot de passe Garmin sert une seule fois et n’est jamais enregistré.</li>
        <li>Rien n’est modifié sans ton accord, et tout s’annule.</li>
      </ul>
    </section>

    <footer class="fine">stravaXgarmin n’est affilié ni à Strava, ni à Garmin. L’accès à Garmin n’est pas officiel : il peut changer sans prévenir.</footer>
  </div>
</template>

<style scoped>
.landing {
  gap: 48px;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 600;
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 40px;
  margin-top: -16px;
}

.pitch {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.title {
  font-size: 56px;
  line-height: 0.98;
}

.lead {
  font-size: 18px;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cta {
  --brand: var(--strava);
}

.center {
  align-self: center;
}

.err {
  margin: 0;
  font-weight: 600;
  color: var(--ko);
}

.week {
  margin-inline: -20px;
  width: calc(100% + 40px);
}

.reasons {
  display: grid;
  gap: 28px;
}

.reasons p {
  margin: 6px 0 0;
  max-width: 44ch;
  color: var(--ink-2);
}

.privacy ul {
  margin: 12px 0 0;
  padding-left: 20px;
  color: var(--ink-2);
}

.privacy li + li {
  margin-top: 8px;
}

@media (min-width: 720px) {
  .week {
    margin: 0;
    width: 100%;
  }

  .reasons {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 32px;
  }
}

@media (min-width: 960px) {
  .landing {
    max-width: 1120px;
    gap: 72px;
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 460px;
    align-items: center;
    gap: 64px;
    margin-top: 0;
  }

  .title {
    font-size: 84px;
  }

  .actions {
    max-width: 400px;
  }
}
</style>
