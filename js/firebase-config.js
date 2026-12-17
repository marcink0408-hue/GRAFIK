// Firebase Realtime Database – konfiguracja
// Uzupełnij własnymi danymi z konsoli Firebase (Projekt → Ustawienia projektu → Ogólne → Twoje aplikacje).
// Jeśli pola pozostaną puste, aplikacja działa wyłącznie lokalnie (localStorage) i nie synchronizuje się z Firebase.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  databaseURL: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// Czy konfiguracja jest uzupełniona (wszystkie pola niepuste)
export function firebaseConfigIsReady() {
  if (!firebaseConfig) return false;
  const required = ["apiKey", "databaseURL", "projectId"];
  return required.every(k => firebaseConfig[k] && firebaseConfig[k].trim() !== "");
}