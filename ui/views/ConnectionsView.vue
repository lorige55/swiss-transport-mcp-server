<script setup lang="ts">
import type { Connection, ViewData } from "../../src/types";
import { ymd } from "../../src/timefmt";
import ConnectionCard from "../components/ConnectionCard.vue";

const props = defineProps<{
  data: Extract<ViewData, { kind: "connections" }>;
  pagingBusy: boolean;
  pagingNote: string;
}>();

const emit = defineEmits<{
  page: [direction: "earlier" | "later"];
  select: [connection: Connection];
}>();

function headerDate(): string {
  return ymd(props.data.connections[0]?.from.planned ?? null);
}
</script>

<template>
  <div>
    <header class="header">
      <div class="header-text">
        <h1 class="title">{{ data.fromName }} → {{ data.toName }}</h1>
        <p class="date">{{ headerDate() }}</p>
      </div>
      <div class="pager">
        <button type="button" :disabled="pagingBusy" @click="emit('page', 'earlier')">
          ‹ Früher
        </button>
        <button type="button" :disabled="pagingBusy" @click="emit('page', 'later')">
          Später ›
        </button>
      </div>
    </header>

    <p v-if="pagingNote" class="paging-note" role="status">{{ pagingNote }}</p>

    <div v-if="data.connections.length === 0" class="empty">
      Keine Verbindungen gefunden
    </div>

    <ul class="list">
      <li v-for="c in data.connections" :key="c.id">
        <ConnectionCard :connection="c" @select="emit('select', c)" />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.title {
  font-size: 17px;
  font-weight: 700;
  margin: 0;
}

.date {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.pager {
  display: flex;
  gap: 8px;
}

.paging-note {
  color: var(--muted);
  font-size: 12px;
  margin: 0 0 8px;
}

.empty {
  background: var(--surface);
  border-radius: var(--radius-card);
  padding: 24px 16px;
  text-align: center;
  color: var(--muted);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
