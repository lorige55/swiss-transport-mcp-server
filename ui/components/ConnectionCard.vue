<script setup lang="ts">
import { ref } from "vue";
import type { Connection } from "../../src/types";
import { hm } from "../../src/timefmt";
import DelayTag from "./DelayTag.vue";
import JourneyBar from "./JourneyBar.vue";
import OccupancyIcon from "./OccupancyIcon.vue";
import StopTimeline from "./StopTimeline.vue";

const props = defineProps<{ connection: Connection }>();
const emit = defineEmits<{ select: [] }>();

const expanded = ref(false);

function toggle(): void {
  expanded.value = !expanded.value;
  if (expanded.value) emit("select");
}

function transfersLabel(): string {
  const n = props.connection.transfers;
  return n === 1 ? "1 Umstieg" : `${n} Umstiege`;
}
</script>

<template>
  <article class="card">
    <button
      type="button"
      class="card-head"
      :aria-expanded="expanded"
      @click="toggle"
    >
      <div class="times">
        <span class="time">
          {{ hm(connection.from.planned) }}
          <DelayTag :delay="connection.from.delayMin" />
        </span>
        <span class="times-arrow" aria-hidden="true">→</span>
        <span class="time">
          {{ hm(connection.to.planned) }}
          <DelayTag :delay="connection.to.delayMin" />
        </span>
      </div>

      <JourneyBar :legs="connection.legs" :total-min="connection.durationMin" />

      <div class="meta">
        <span>{{ connection.durationMin }} min</span>
        <span aria-hidden="true">·</span>
        <span>{{ transfersLabel() }}</span>
        <template v-if="connection.from.platform">
          <span aria-hidden="true">·</span>
          <span :class="{ 'platform-changed': connection.from.platformChanged }">
            Gl. {{ connection.from.platform }}
            <template v-if="connection.from.platformChanged && connection.from.plannedPlatform">
              (geändert, urspr. {{ connection.from.plannedPlatform }})
            </template>
          </span>
        </template>
        <OccupancyIcon
          v-if="connection.occupancy2nd !== null"
          class="occupancy"
          :level="connection.occupancy2nd"
        />
      </div>
    </button>

    <StopTimeline v-if="expanded" :legs="connection.legs" />
  </article>
</template>

<style scoped>
.card {
  background: var(--surface);
  border-radius: var(--radius-card);
  overflow: hidden;
}

.card-head {
  display: block;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  border-radius: 0;
  padding: 12px 16px;
}

.card-head:hover {
  background: var(--surface-2);
}

.times {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.time {
  font-size: 20px;
  font-weight: 700;
  white-space: nowrap;
}

.times-arrow {
  color: var(--muted);
  flex: 1;
  text-align: center;
}

.meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
  color: var(--muted);
  font-size: 12px;
}

.platform-changed {
  color: var(--delay);
  font-weight: 600;
}

.occupancy {
  margin-left: auto;
}
</style>
