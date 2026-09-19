<script setup lang="ts">
import { computed, ref } from "vue";
import type { Mode, ViewData } from "../../src/types";
import { hm } from "../../src/timefmt";
import DelayTag from "../components/DelayTag.vue";

const props = defineProps<{ data: Extract<ViewData, { kind: "departures" }> }>();

const MODE_LABELS: Partial<Record<Mode, string>> = {
  train: "Zug",
  bus: "Bus",
  tram: "Tram",
  ship: "Schiff",
  cableway: "Bahn/Bergbahn",
};

const activeMode = ref<Mode | null>(null);

const availableModes = computed<Mode[]>(() => {
  const seen = new Set<Mode>();
  for (const e of props.data.entries) seen.add(e.mode);
  return [...seen];
});

const filtered = computed(() =>
  activeMode.value === null
    ? props.data.entries
    : props.data.entries.filter((e) => e.mode === activeMode.value),
);

function toggleMode(mode: Mode): void {
  activeMode.value = activeMode.value === mode ? null : mode;
}
</script>

<template>
  <div>
    <header class="header">
      <h1 class="title">{{ data.station }}</h1>
      <p class="subtitle">{{ data.type === "arrival" ? "Ankünfte" : "Abfahrten" }}</p>
    </header>

    <div v-if="availableModes.length > 1" class="chips" role="group" aria-label="Verkehrsmittel filtern">
      <button
        v-for="mode in availableModes"
        :key="mode"
        type="button"
        class="chip"
        :class="{ active: activeMode === mode }"
        :aria-pressed="activeMode === mode"
        @click="toggleMode(mode)"
      >
        {{ MODE_LABELS[mode] ?? mode }}
      </button>
    </div>

    <ul class="board">
      <li v-for="(e, i) in filtered" :key="i" class="row">
        <span class="time">
          {{ hm(e.time.planned) }}
          <DelayTag :delay="e.time.delayMin" />
        </span>
        <span class="line" :class="`mode-${e.mode}`">{{ e.line }}</span>
        <span class="direction">{{ e.direction }}</span>
        <span
          v-if="e.time.platform"
          class="platform"
          :class="{ 'platform-changed': e.time.platformChanged }"
        >
          Gl. {{ e.time.platform }}
        </span>
      </li>
    </ul>

    <p v-if="filtered.length === 0" class="empty">Keine Einträge</p>
  </div>
</template>

<style scoped>
.header {
  margin-bottom: 10px;
}

.title {
  font-size: 17px;
  font-weight: 700;
  margin: 0;
}

.subtitle {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.chip {
  border-radius: 999px;
  padding: 3px 12px;
  font-size: 12px;
}

.chip.active {
  background: var(--text);
  color: var(--bg);
  border-color: var(--text);
}

.board {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--surface);
  border-radius: var(--radius-card);
  overflow: hidden;
}

.row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 9px 14px;
}

.row + .row {
  border-top: 1px solid var(--divider);
}

.time {
  flex: none;
  width: 58px;
  font-weight: 700;
  white-space: nowrap;
}

.line {
  flex: none;
  min-width: 52px;
  padding: 1px 6px;
  border-radius: var(--radius-badge);
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  text-align: center;
}

.mode-train { background: var(--mode-train); }
.mode-tram { background: var(--mode-tram); }
.mode-bus { background: var(--mode-bus); }
.mode-ship { background: var(--mode-ship); }
.mode-cableway { background: var(--mode-cableway); }
.mode-walk { background: var(--walk); }

.direction {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform {
  flex: none;
  color: var(--muted);
  font-size: 12px;
}

.platform-changed {
  color: var(--delay);
  font-weight: 600;
}

.empty {
  text-align: center;
  color: var(--muted);
}
</style>
