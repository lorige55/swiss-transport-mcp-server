<script setup lang="ts">
defineProps<{ level: 0 | 1 | 2 | 3 }>();
</script>

<template>
  <span class="occupancy" :aria-label="`Belegung 2. Klasse: ${level} von 3`" role="img">
    <svg
      v-for="i in 3"
      :key="i"
      class="figure"
      :class="{ filled: i <= level }"
      viewBox="0 0 10 12"
      width="8"
      height="10"
      aria-hidden="true"
    >
      <circle cx="5" cy="2.5" r="2.2" />
      <path d="M1 12 C1 7.5 9 7.5 9 12 Z" />
    </svg>
  </span>
</template>

<style scoped>
.occupancy {
  display: inline-flex;
  gap: 1px;
  align-items: center;
}

.figure {
  fill: var(--divider);
}

.figure.filled {
  fill: var(--muted);
}
</style>
