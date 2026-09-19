<script setup lang="ts">
import { computed } from "vue";
import type { Leg } from "../../src/types";
import LineBadge from "./LineBadge.vue";

const props = defineProps<{ legs: Leg[]; totalMin: number }>();

interface Segment {
  leg: Leg;
  fraction: number;
  showBadge: boolean;
}

const segments = computed<Segment[]>(() => {
  const total = Math.max(
    1,
    props.legs.reduce((sum, l) => sum + Math.max(1, l.durationMin), 0),
  );
  return props.legs.map((leg) => {
    const fraction = Math.max(0.06, Math.max(1, leg.durationMin) / total);
    return { leg, fraction, showBadge: leg.mode !== "walk" && fraction >= 0.18 };
  });
});

function barLabel(): string {
  return props.legs
    .map((l) => (l.mode === "walk" ? `Fussweg ${l.walkMin ?? l.durationMin} min` : l.line))
    .filter(Boolean)
    .join(", ");
}
</script>

<template>
  <div class="bar" role="img" :aria-label="barLabel()">
    <template v-for="(seg, i) in segments" :key="i">
      <span v-if="i > 0" class="transfer-dot" aria-hidden="true"></span>
      <span
        class="segment"
        :class="[`mode-${seg.leg.mode}`]"
        :style="{ flexGrow: seg.fraction }"
      >
        <LineBadge v-if="seg.showBadge" :leg="seg.leg" compact />
      </span>
    </template>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  gap: 2px;
  width: 100%;
  min-height: 18px;
}

.segment {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-basis: 0;
  min-width: 8px;
  height: 14px;
  border-radius: 7px;
  overflow: hidden;
}

.mode-train { background: var(--mode-train); }
.mode-tram { background: var(--mode-tram); }
.mode-bus { background: var(--mode-bus); }
.mode-ship { background: var(--mode-ship); }
.mode-cableway { background: var(--mode-cableway); }

.mode-walk {
  background: none;
  border-top: 2px dashed var(--walk);
  border-radius: 0;
  height: 0;
  align-self: center;
}

.transfer-dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--muted);
}
</style>
