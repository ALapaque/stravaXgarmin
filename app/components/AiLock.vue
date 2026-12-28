<script setup lang="ts">
/*
 * Fonctions IA réservées à qui a activé l'IA (clé Gemini, Mistral ou OpenAI) : sans clé, le contenu
 * (des lignes d'exemple, jamais de vraies propositions) est masqué sous un bouton de connexion.
 */

withDefaults(defineProps<{ text?: string }>(), {
  text: 'Active l’IA pour obtenir des propositions. C’est gratuit avec Gemini.',
})

const { connected, available, connect } = useChatGpt()
const locked = computed(() => !connected.value)
</script>

<template>
  <div class="ai-lock" :class="{ locked }">
    <div class="content" :aria-hidden="locked" :inert="locked || undefined">
      <slot :locked="locked" />
    </div>
    <div v-if="locked" class="overlay">
      <p>{{ text }}</p>
      <button v-if="available" type="button" class="btn btn--primary btn--sm" @click="connect">
        Activer l’IA
      </button>
      <span v-else class="soon">Connexion ChatGPT bientôt disponible</span>
    </div>
  </div>
</template>

<style scoped>
.ai-lock {
  position: relative;
}

.locked .content {
  display: none;
}

.overlay {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.soon {
  padding: 8px 14px;
  border-radius: var(--r-pill);
  font-size: 14px;
  font-weight: 700;
  color: var(--chatgpt);
  background: color-mix(in srgb, var(--chatgpt) 16%, transparent);
}

.overlay p {
  margin: 0;
  max-width: 40ch;
}
</style>
