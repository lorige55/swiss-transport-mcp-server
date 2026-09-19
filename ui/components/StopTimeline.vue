<script setup lang="ts">
import { ref } from "vue";
import type { Leg, StopTime } from "../../src/types";
import { hm } from "../../src/timefmt";
import DelayTag from "./DelayTag.vue";
import LineBadge from "./LineBadge.vue";

defineProps<{ legs: Leg[] }>();

const openStops = ref<Set<number>>(new Set());

function toggleStops(index: number): void {
  const next = new Set(openStops.value);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  openStops.value = next;
}

function platformText(st: StopTime): string {
  if (!st.platform) return "";
  if (st.platformChanged && st.plannedPlatform) {
    return `Gl. ${st.platform} (geändert, urspr. ${st.plannedPlatform})`;
  }
  return `Gl. ${st.platform}`;
}

function hasStops(leg: Leg): boolean {
  return (leg.stops?.length ?? 0) > 0;
}
</script>

<template>
  <div class="timeline">
    <section
      v-for="(leg, i) in legs"
      :key="i"
      class="leg"
      :class="{ walk: leg.mode === 'walk' }"
    >
      <template v-if="leg.mode === 'walk'">
        <p class="walk-row">
          Fussweg {{ leg.from.name }} → {{ leg.to.name }}
          ({{ leg.walkMin ?? leg.durationMin }} min)
        </p>
      </template>

      <template v-else>
        <p class="leg-head">
          <LineBadge :leg="leg" />
          <span v-if="leg.direction" class="direction">Richtung {{ leg.direction }}</span>
          <span v-if="leg.operator" class="operator">{{ leg.operator }}</span>
        </p>

        <div class="stop-row">
          <span class="stop-time">
            {{ hm(leg.from.planned) }}
            <DelayTag :delay="leg.from.delayMin" />
          </span>
          <span class="stop-name">{{ leg.from.name }}</span>
          <span
            class="stop-platform"
            :class="{ 'platform-changed': leg.from.platformChanged }"
          >
            {{ platformText(leg.from) }}
          </span>
        </div>

        <div v-if="hasStops(leg)" class="intermediate">
          <button
            type="button"
            class="stops-toggle"
            :aria-expanded="openStops.has(i)"
            @click="toggleStops(i)"
          >
            {{ openStops.has(i) ? "Zwischenhalte ausblenden" : "Zwischenhalte anzeigen" }}
            ({{ leg.stops?.length }})
          </button>
          <ul v-if="openStops.has(i)" class="stops-list">
            <li v-for="(stop, j) in leg.stops" :key="j" class="stop-row small">
              <span class="stop-time">
                {{ hm(stop.planned) }}
                <DelayTag :delay="stop.delayMin" />
              </span>
              <span class="stop-name">{{ stop.name }}</span>
              <span class="stop-platform">{{ stop.platform ? `Gl. ${stop.platform}` : "" }}</span>
            </li>
          </ul>
        </div>

        <div class="stop-row">
          <span class="stop-time">
            {{ hm(leg.to.planned) }}
            <DelayTag :delay="leg.to.delayMin" />
          </span>
          <span class="stop-name">{{ leg.to.name }}</span>
          <span
            class="stop-platform"
            :class="{ 'platform-changed': leg.to.platformChanged }"
          >
            {{ platformText(leg.to) }}
          </span>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.timeline {
  border-top: 1px solid var(--divider);
  padding: 4px 16px 12px;
}

.leg {
  padding: 10px 0;
  border-left: 3px solid var(--divider);
  padding-left: 12px;
}

.leg + .leg {
  border-top: 1px solid var(--divider);
}

.leg.walk {
  border-left-style: dashed;
  border-left-color: var(--walk);
}

.walk-row {
  margin: 0;
  color: var(--muted);
}

.leg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin: 0 0 8px;
}

.direction {
  font-weight: 600;
}

.operator {
  color: var(--muted);
  font-size: 12px;
}

.stop-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 2px 0;
}

.stop-row.small {
  color: var(--muted);
  font-size: 12px;
}

.stop-time {
  flex: none;
  width: 52px;
  font-weight: 600;
  white-space: nowrap;
}

.stop-row.small .stop-time {
  font-weight: 400;
}

.stop-name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.stop-platform {
  flex: none;
  color: var(--muted);
  font-size: 12px;
}

.platform-changed {
  color: var(--delay);
  font-weight: 600;
}

.intermediate {
  margin: 4px 0;
}

.stops-toggle {
  background: none;
  border: none;
  color: var(--focus);
  padding: 2px 0;
  font-size: 12px;
}

.stops-list {
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
}
</style>
