/** Typography for standalone print windows, which do not inherit app styles. */
export const printTypographyCss = `
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap");
body{font-family:Inter,ui-sans-serif,system-ui,sans-serif;font-variant-numeric:tabular-nums}
button,input,select,textarea{font-family:inherit;font-variant-numeric:inherit}
`;