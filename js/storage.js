const KEY="wattwise-state-v1";
export function loadState(){try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch{return null}}
export function saveState(state){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
export function loadTheme(){return localStorage.getItem("wattwise-theme")||"light"}
export function saveTheme(theme){localStorage.setItem("wattwise-theme",theme)}
