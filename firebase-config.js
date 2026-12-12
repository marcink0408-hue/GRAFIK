// Konfiguracja Firebase – uzupełnij własnymi wartościami z konsoli Firebase (Ustawienia projektu).
export const firebaseConfig = {
  apiKey: "TWOJ_API_KEY",
  authDomain: "TWOJ-PROJEKT-ID.firebaseapp.com",
  databaseURL: "https://TWOJ-PROJEKT-ID-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "TWOJ-PROJEKT-ID",
  appId: "TWOJ_APP_ID",
};

// URL funkcji Cloud Functions przelicz_grafik (region europe-west1).
export const FUNCTION_URL = "https://europe-west1-TWOJ-PROJEKT-ID.cloudfunctions.net/przelicz_grafik";