// Enables Tailwind CSS v4 PostCSS compiler so @import "tailwindcss" and @theme inline compile properly
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
