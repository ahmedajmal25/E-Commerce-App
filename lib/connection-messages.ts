// For moments when the page's own translations may not have loaded.
import { isLanguage, LANGUAGE_COOKIE, type Language } from "./languages";

const MESSAGES = {
  en: {
    title: "Back soon",
    down: "We can’t open this page right now. We’ll keep trying, and it will appear here as soon as it’s ready.",
    offline: "You seem to be offline. Check your internet connection.",
    retry: "Try again now",
    unreachable: "We couldn’t reach the store. Check your connection and try again.",
    fields: "Please check the highlighted fields.",
    tooMany: "That’s a lot of tries in a row. Please wait a minute, then try again.",
    unknown: "Something went wrong. Please try again.",
  },
  de: {
    title: "Gleich zurück",
    down: "Diese Seite lässt sich gerade nicht öffnen. Wir versuchen es weiter, und sie erscheint hier, sobald sie wieder da ist.",
    offline: "Sie sind anscheinend offline. Bitte prüfen Sie Ihre Internetverbindung.",
    retry: "Jetzt erneut versuchen",
    unreachable: "Der Shop ist nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
    fields: "Bitte prüfen Sie die markierten Felder.",
    tooMany: "Das waren viele Versuche hintereinander. Bitte warten Sie eine Minute und versuchen Sie es dann erneut.",
    unknown: "Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.",
  },
  fr: {
    title: "De retour bientôt",
    down: "Impossible d’ouvrir cette page pour le moment. Nous continuons d’essayer : elle s’affichera ici dès qu’elle sera prête.",
    offline: "Vous semblez être hors ligne. Vérifiez votre connexion Internet.",
    retry: "Réessayer maintenant",
    unreachable: "La boutique est injoignable. Vérifiez votre connexion et réessayez.",
    fields: "Veuillez vérifier les champs signalés.",
    tooMany: "Vous avez fait beaucoup d’essais à la suite. Attendez une minute, puis réessayez.",
    unknown: "Une erreur s’est produite. Veuillez réessayer.",
  },
  es: {
    title: "Volvemos pronto",
    down: "No podemos abrir esta página en este momento. Seguiremos intentándolo y aparecerá aquí en cuanto esté lista.",
    offline: "Parece que no tiene conexión. Compruebe su conexión a Internet.",
    retry: "Intentar de nuevo",
    unreachable: "No hemos podido conectar con la tienda. Compruebe su conexión e inténtelo de nuevo.",
    fields: "Revise los campos marcados.",
    tooMany: "Son muchos intentos seguidos. Espere un minuto e inténtelo de nuevo.",
    unknown: "Algo ha salido mal. Inténtelo de nuevo.",
  },
} satisfies Record<Language, Record<string, string>>;

/** Only in the browser. */
export function connectionLanguage(): Language {
  const chosen = document.cookie.match(new RegExp(`(?:^|; )${LANGUAGE_COOKIE}=(\\w+)`))?.[1];
  return (
    [chosen, document.documentElement.lang, navigator.language.slice(0, 2)].find(isLanguage) ?? "en"
  );
}

export function connectionMessages(language: Language = connectionLanguage()) {
  return MESSAGES[language];
}
