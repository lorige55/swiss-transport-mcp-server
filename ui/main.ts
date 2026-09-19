import { createApp } from "vue";
import App from "./App.vue";
import "./styles.css";

const app = createApp(App);

// Dev-only fixture mode: `vite dev` + ?fixture=connections|departures renders
// normalized fixture data without a host.
const fixture = import.meta.env.DEV
  ? new URLSearchParams(location.search).get("fixture")
  : null;

app.provide("fixture", fixture);
app.mount("#app");
