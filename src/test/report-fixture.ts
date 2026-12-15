import { createWorkload } from "../lib/workload";

export const reportLine = () => ({
  ...createWorkload(),
  model: "gpt-6.3-astra",
  name: "Acme billing: founder@example.com",
});
