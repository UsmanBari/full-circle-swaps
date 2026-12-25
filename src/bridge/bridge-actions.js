// What this page shares with every other agent site: the public card, and nothing else.
// It runs in a hidden frame on this site's own origin.
export function registerActions(registry) {
  registry.register({
    name: "get_swap_card",
    description: "Read this person's public swap card: what they give, what they need and whose pages they know.",
    effect: "read", availability: "bridge", callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async execute() {
      const response = await fetch(new URL("../swap-card.json", import.meta.url), { cache: "no-cache" });
      if (!response.ok) return { ok: false, reason: "This person's card cannot be read right now." };
      const { name, about, gives, needs, knows } = await response.json();
      return { ok: true, name, about, gives, needs, knows };
    },
  });
}
