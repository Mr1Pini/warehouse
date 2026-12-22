import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const vendorGroups = [
  { name: "react", test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/ },
  { name: "data", test: /node_modules[\\/](@tanstack|axios)[\\/]/ },
  { name: "forms", test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
];

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: vendorGroups },
      },
    },
  },
});
