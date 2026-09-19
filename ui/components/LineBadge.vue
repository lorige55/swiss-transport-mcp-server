<script setup lang="ts">
import type { Leg } from "../../src/types";

defineProps<{ leg: Leg; compact?: boolean }>();
</script>

<template>
  <span class="badge" :class="[`mode-${leg.mode}`, { compact }]">{{ leg.line }}</span>
</template>

<style scoped>
.badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: var(--radius-badge);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  color: #fff;
}

.badge.compact {
  background: none;
  padding: 0 4px;
  font-size: 10px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mode-train { background: var(--mode-train); }
.mode-tram { background: var(--mode-tram); }
.mode-bus { background: var(--mode-bus); }
.mode-ship { background: var(--mode-ship); }
.mode-cableway { background: var(--mode-cableway); }
.mode-walk { background: var(--walk); }
</style>
