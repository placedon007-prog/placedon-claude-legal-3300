/** Shared by the server layout (pre-paint script) and the client theme store. */
export const THEME_KEY = "placedon.console.theme.v1";

/** Runs before first paint: a dark reload must not flash white. */
export const THEME_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark")document.documentElement.classList.add("console-dark")}catch(e){}`;
