<script setup lang="ts">
defineProps<{ delay: number | null }>();
</script>

<template>
  <span v-if="delay != null && delay !== 0" class="delay">+{{ delay }}'</span>
</template>

<style scoped>
.delay {
  color: var(--delay);
  font-size: 0.75em;
  font-weight: 700;
  vertical-align: super;
  white-space: nowrap;
}
</style>
