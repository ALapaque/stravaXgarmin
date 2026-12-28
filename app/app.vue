<script setup lang="ts">
const { theme } = useTheme()

useHead({
  htmlAttrs: { 'data-theme': theme },
  // Auto : une couleur par préférence du téléphone ; sinon celle du thème choisi
  meta: [
    { key: 'tc-dark', name: 'theme-color', media: '(prefers-color-scheme: dark)', content: () => THEME_BG[theme.value === 'clair' ? 'clair' : 'sombre'] },
    { key: 'tc-light', name: 'theme-color', media: '(prefers-color-scheme: light)', content: () => THEME_BG[theme.value === 'sombre' ? 'sombre' : 'clair'] },
  ],
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UpdateDialog />
</template>
