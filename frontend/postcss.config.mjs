/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    // Tailwind CSS v4 is a PostCSS plugin (no tailwind.config.js scan needed)
    "@tailwindcss/postcss": {},
  },
};

export default config;
