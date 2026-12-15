/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{html,js,svelte,ts}"],
  theme: {
    extend: {
      // mcpword: from here on the MCP control shows the word beside its icon.
      // btnwords: from here on download and logout show their words, below only the icon.
      // mcppanel: from here on the panel hangs from the control (below, it spans the viewport).
      screens: { mcpword: "95rem", mcppanel: "900px", btnwords: "91rem" },
      colors: {
        off_white: "#E7E6E5",
        ahb_primary: "#ff569c",
        ahb_secondary: "#F4E0E1",
        ahb_tone: "#ebbec1",
        bedingungsbaum_primary: "#e5bd5c",
        bedingungsbaum_secondary: "#F4E2B9",
        ebd_primary: "#8BA2D7",
        ebd_secondary: "#C2CEE9",
        fristenkalender_primary: "#abdcd3",
        fristenkalender_secondary: "#D4EDE8",
        fristenkalender_tone: "#73B2A5",
        mako_primary: "#aca3e1",
        weichesschwarz: "#25241D",
      },
    },
  },
  plugins: [],
};
